alter table public.orders add column request_key uuid, add column payment_due_at timestamptz, add column payment_ready_at timestamptz, add column pix_receiver jsonb;
create unique index orders_request_key on public.orders(user_id,request_key);
create table public.order_resolutions (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 kind text not null check(kind in ('return','late_payment','refund')), amount numeric(10,2) not null default 0 check(amount>=0),
 reference text, note text not null, user_id uuid not null, created_at timestamptz not null default now(),
 unique(order_id,kind)
);
grant select on public.order_resolutions to authenticated;
grant all on public.order_resolutions to service_role;
alter table public.order_resolutions enable row level security;
create policy "staff read resolutions" on public.order_resolutions for select to authenticated using(public.is_staff(auth.uid()));

create or replace function public.place_order(p_items jsonb,p_customer jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); oid uuid; onum bigint; it jsonb; v record; q int; sub numeric(10,2):=0; disc numeric(10,2):=0; cp record; ship jsonb; settings public.store_settings; rkey uuid; expected numeric; total_value numeric(10,2);
begin
 if uid is null then raise exception 'Faça login para finalizar o pedido.'; end if;
 rkey:=(p_customer->>'request_key')::uuid;
 if rkey is null then raise exception 'Atualize a página para finalizar com segurança.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text||rkey::text,0));
 select id into oid from public.orders where user_id=uid and request_key=rkey;
 if found then return oid; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)=0 then raise exception 'Seu carrinho está vazio.'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where (x->>'quantity') !~ '^[1-9][0-9]*$' or (x->>'variant_id') is null) then raise exception 'Quantidade ou variação inválida.'; end if;
 if (select count(*) from jsonb_array_elements(p_items)) <> (select count(distinct x->>'variant_id') from jsonb_array_elements(p_items) x) then raise exception 'Variações repetidas no carrinho.'; end if;
 if coalesce(trim(p_customer->>'name'),'')='' or length(trim(p_customer->>'name'))>200 or coalesce(trim(p_customer->>'street'),'')='' or coalesce(trim(p_customer->>'number'),'')='' or coalesce(trim(p_customer->>'city'),'')='' then raise exception 'Preencha nome e endereço completo.'; end if;
 if regexp_replace(coalesce(p_customer->>'phone',''),'[^0-9]','','g') !~ '^[0-9]{10,13}$' or regexp_replace(coalesce(p_customer->>'cep',''),'[^0-9]','','g') !~ '^[0-9]{8}$' or upper(coalesce(p_customer->>'state','')) not in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO') then raise exception 'Confira telefone, CEP e UF.'; end if;
 select * into settings from public.store_settings where id for share;
 perform 1 from public.products where id in (select product_id from public.product_variants where id in(select (x->>'variant_id')::uuid from jsonb_array_elements(p_items)x)) order by id for share;
 perform 1 from public.product_variants where id in(select (x->>'variant_id')::uuid from jsonb_array_elements(p_items)x) order by id for update;
 for it in select x from jsonb_array_elements(p_items)x order by x->>'variant_id' loop
  q:=(it->>'quantity')::int;
  select pv.stock,p.status,coalesce(p.promo_price,p.price) as price into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=(it->>'variant_id')::uuid;
  if not found or v.status<>'available' then raise exception 'Um produto não está mais disponível. Revise o carrinho.'; end if;
  if v.stock<q then raise exception 'Estoque insuficiente. Revise o carrinho.'; end if;
  sub:=sub+v.price*q;
 end loop;
 if coalesce(trim(p_customer->>'coupon'),'')<>'' then
  perform 1 from public.coupons where code=upper(trim(p_customer->>'coupon')) for update;
  select * into cp from public.resolve_coupon(p_customer->>'coupon',sub,uid);
  disc:=cp.discount;
 end if;
 ship:=public.shipping_quote(sub-disc);
 total_value:=sub-disc+(ship->>'cost')::numeric;
 expected:=(p_customer->>'expected_total')::numeric;
 if expected is null or expected<>total_value or (p_customer->>'expected_shipping_mode') is distinct from (ship->>'mode') then raise exception 'Valores alterados. Revise o resumo e confirme novamente.'; end if;
 insert into public.orders(user_id,request_key,customer_name,customer_email,customer_phone,cep,street,address_number,complement,district,city,state,notes,subtotal,discount,coupon_code,shipping_mode,shipping_cost,total,payment_ready_at,payment_due_at,pix_receiver)
 values(uid,rkey,trim(p_customer->>'name'),(select email from auth.users where id=uid),trim(p_customer->>'phone'),trim(p_customer->>'cep'),trim(p_customer->>'street'),trim(p_customer->>'number'),nullif(trim(p_customer->>'complement'),''),nullif(trim(p_customer->>'district'),''),trim(p_customer->>'city'),upper(p_customer->>'state'),nullif(trim(p_customer->>'notes'),''),sub,disc,case when disc>0 then cp.code else null end,ship->>'mode',(ship->>'cost')::numeric,total_value,case when ship->>'mode'<>'combine' then now() end,case when ship->>'mode'<>'combine' and settings.auto_cancel_hours is not null then now()+make_interval(hours=>settings.auto_cancel_hours) end,jsonb_build_object('pix_key',settings.pix_key,'pix_name',settings.pix_name,'pix_city',settings.pix_city)) returning id,number into oid,onum;
 for it in select x from jsonb_array_elements(p_items)x order by x->>'variant_id' loop
  select pv.id,pv.color_name,p.id as product_id,p.name,coalesce(p.promo_price,p.price) as price into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=(it->>'variant_id')::uuid;
  q:=(it->>'quantity')::int;
  insert into public.order_items(order_id,product_id,variant_id,product_name,color_name,unit_price,quantity) values(oid,v.product_id,v.id,v.name,v.color_name,v.price,q);
  insert into public.stock_movements(variant_id,type,quantity,reason,user_id) values(v.id,'sale',-q,'Pedido #'||onum,uid);
 end loop;
 if disc>0 then update public.coupons set used_count=used_count+1 where id=cp.coupon_id; end if;
 insert into public.order_events(order_id,status,note,user_id) values(oid,'pending_payment','Pedido criado',uid);
 if total_value=0 and ship->>'mode'<>'combine' then
  update public.orders set status='paid',payment_due_at=null where id=oid;
  insert into public.order_events(order_id,status,note,user_id) values(oid,'paid','Pedido sem valor a pagar; nenhuma cobrança Pix.',uid);
 end if;
 return oid;
end $$;

create or replace function public.set_order_shipping(p_order uuid,p_cost numeric) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders; s public.store_settings;
begin
 if not coalesce(public.is_staff(auth.uid()),false) then raise exception 'Sem permissão.'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found then raise exception 'Pedido não encontrado.'; end if;
 if o.user_id=auth.uid() then raise exception 'Você não pode alterar o frete do próprio pedido.'; end if;
 if o.status<>'pending_payment' or (o.payment_due_at is not null and o.payment_due_at<=now()) then raise exception 'Pedido não disponível para alterar frete.'; end if;
 if p_cost is null or p_cost<0 or p_cost>10000 or p_cost::text in ('NaN','Infinity','-Infinity') then raise exception 'Valor de frete inválido.'; end if;
 select * into s from public.store_settings where id;
 update public.orders set shipping_cost=round(p_cost,2),shipping_mode=case when p_cost=0 then 'free' else 'fixed' end,total=subtotal-discount+round(p_cost,2),payment_ready_at=coalesce(payment_ready_at,now()),payment_due_at=case when payment_ready_at is null and s.auto_cancel_hours is not null then now()+make_interval(hours=>s.auto_cancel_hours) else payment_due_at end,pix_receiver=case when payment_ready_at is null then jsonb_build_object('pix_key',s.pix_key,'pix_name',s.pix_name,'pix_city',s.pix_city) else pix_receiver end where id=p_order;
 insert into public.order_events(order_id,status,note,user_id) values(p_order,o.status,'Frete definido: R$ '||round(p_cost,2)::text,auth.uid());
 if o.subtotal-o.discount+round(p_cost,2)=0 then
  update public.orders set status='paid',payment_due_at=null where id=p_order;
  insert into public.order_events(order_id,status,note,user_id) values(p_order,'paid','Pedido sem valor a pagar; nenhuma cobrança Pix.',auth.uid());
 end if;
end $$;

-- Extend the audited status function without replacing its authorization/coupon/stock logic.
do $$ declare def text; begin
 def:=pg_get_functiondef('public.set_order_status(uuid,public.order_status,text)'::regprocedure);
 def:=replace(def,'if p_status=''pending_payment'' then', E'if p_status=''cancelled'' and o.status<>''pending_payment'' then raise exception ''Pedido pago exige devolução registrada; cancelamento não devolve mercadoria automaticamente.''; end if;\n if (o.status=''paid'' and p_status not in (''preparing'',''shipped'',''delivered'')) or (o.status=''preparing'' and p_status not in (''shipped'',''delivered'')) or (o.status=''shipped'' and p_status<>''delivered'') or o.status=''delivered'' then raise exception ''Transição de status inválida.''; end if;\n if p_status=''pending_payment'' then');
 execute def;
 def:=pg_get_functiondef('public.confirm_order_pix(uuid,text,numeric,timestamptz)'::regprocedure);
 def:=replace(def,'if o.status<>''pending_payment'' then',E'if o.status=''paid'' and exists(select 1 from public.order_payment_confirmations where order_id=p_order and bank_reference=trim(p_reference) and amount=p_amount) then return; end if;\n if o.payment_due_at is not null and p_received_at>o.payment_due_at then raise exception ''Pagamento após o prazo: registre a ocorrência para análise e reembolso.''; end if;\n if o.status<>''pending_payment'' then');
 execute def;
end $$;

create or replace function public.cancel_expired_orders() returns int language plpgsql security definer set search_path=public as $$
declare o record; n int:=0;
begin
 for o in select id from public.orders where status='pending_payment' and payment_due_at<now() for update skip locked loop
  perform public.set_order_status(o.id,'cancelled','Prazo encerrado sem confirmação de recebimento.'); n:=n+1;
 end loop;
 return n;
end $$;

create or replace function public.record_order_resolution(p_order uuid,p_kind text,p_amount numeric,p_reference text,p_note text) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders; it record;
begin
 if not coalesce(public.is_staff(auth.uid()),false) then raise exception 'Sem permissão.'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found or o.user_id=auth.uid() then raise exception 'Pedido não disponível para esta operação.'; end if;
 if p_kind not in ('return','late_payment','refund') or length(trim(coalesce(p_note,'')))<5 then raise exception 'Informe operação e motivo válido.'; end if;
 if p_amount is null or p_amount<0 or p_amount::text in ('NaN','Infinity','-Infinity') then raise exception 'Valor inválido.'; end if;
 if p_kind='return' and o.status not in ('paid','preparing','shipped','delivered') then raise exception 'Este pedido não permite devolução.'; end if;
 if p_kind='late_payment' and o.status<>'cancelled' and not(o.status='pending_payment' and o.payment_due_at<=now()) then raise exception 'Este pedido não permite pagamento tardio.'; end if;
 if p_kind in ('refund','late_payment') and (length(trim(coalesce(p_reference,'')))<6 or p_amount<=0) then raise exception 'Informe valor e referência bancária.'; end if;
 if p_kind='refund' and not exists(select 1 from public.order_payment_confirmations where order_id=p_order) and not exists(select 1 from public.order_resolutions where order_id=p_order and kind='late_payment') then raise exception 'Não há recebimento registrado para reembolsar.'; end if;
 if p_kind='refund' and p_amount>coalesce((select amount from public.order_resolutions where order_id=p_order and kind='late_payment'),(select amount from public.order_payment_confirmations where order_id=p_order)) then raise exception 'Reembolso excede o recebimento.'; end if;
 insert into public.order_resolutions(order_id,kind,amount,reference,note,user_id) values(p_order,p_kind,p_amount,nullif(trim(p_reference),''),trim(p_note),auth.uid());
 if p_kind='return' then
  for it in select * from public.order_items where order_id=p_order and variant_id is not null order by variant_id loop
   insert into public.stock_movements(variant_id,type,quantity,reason,user_id) values(it.variant_id,'return',it.quantity,'Devolução física conferida do pedido #'||o.number,auth.uid());
  end loop;
  update public.orders set status='cancelled' where id=p_order;
 elsif p_kind='late_payment' and o.status='pending_payment' then perform public.set_order_status(p_order,'cancelled','Pagamento fora do prazo encaminhado para resolução.');
 end if;
 insert into public.order_events(order_id,status,note,user_id) select p_order,status,case p_kind when 'return' then 'Devolução física conferida: ' when 'refund' then 'Reembolso manual registrado: ' else 'Pagamento tardio registrado: ' end||trim(p_note),auth.uid() from public.orders where id=p_order;
end $$;
revoke all on function public.record_order_resolution(uuid,text,numeric,text,text) from public,anon;
grant execute on function public.record_order_resolution(uuid,text,numeric,text,text) to authenticated;
revoke all on function public.cancel_expired_orders() from public,anon,authenticated;
grant execute on function public.cancel_expired_orders() to service_role;