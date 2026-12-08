drop policy "staff manage" on public.coupons;
create policy "staff read coupons" on public.coupons for select to authenticated using (public.is_staff(auth.uid()));
create policy "admin manage coupons" on public.coupons for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
drop policy "staff manage" on public.products;
create policy "staff read products" on public.products for select to authenticated using (public.is_staff(auth.uid()));
create policy "admin create products" on public.products for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admin delete products" on public.products for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "staff edit products" on public.products for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create or replace function public.guard_product_prices() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if (new.price is distinct from old.price or new.promo_price is distinct from old.promo_price or new.cost is distinct from old.cost)
     and auth.uid() is not null and not public.has_role(auth.uid(),'admin') then
    raise exception 'Apenas administradores podem alterar preços e custos.';
  end if;
  return new;
end $$;
create trigger guard_product_prices before update on public.products for each row execute function public.guard_product_prices();

create table public.order_payment_confirmations (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.orders(id) on delete cascade,
 bank_reference text not null unique check (length(trim(bank_reference)) between 6 and 120),
 amount numeric(10,2) not null check (amount >= 0),
 received_at timestamptz not null,
 confirmed_by uuid not null,
 created_at timestamptz not null default now()
);
grant select on public.order_payment_confirmations to authenticated;
grant all on public.order_payment_confirmations to service_role;
alter table public.order_payment_confirmations enable row level security;
create policy "staff read payment confirmations" on public.order_payment_confirmations for select to authenticated using (public.is_staff(auth.uid()));

create or replace function public.set_order_shipping(p_order uuid, p_cost numeric)
returns void language plpgsql security definer set search_path=public as $$
declare o record;
begin
 if not coalesce(public.is_staff(auth.uid()),false) then raise exception 'Sem permissão para alterar este pedido.'; end if;
 if p_cost is null or p_cost < 0 or p_cost > 10000 or p_cost::text in ('NaN','Infinity','-Infinity') then raise exception 'Valor de frete inválido.'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found then raise exception 'Pedido não encontrado.'; end if;
 if o.user_id=auth.uid() then raise exception 'Você não pode alterar o frete do próprio pedido.'; end if;
 if o.status<>'pending_payment' then raise exception 'O frete só pode ser alterado enquanto o pedido aguarda pagamento.'; end if;
 update public.orders set shipping_cost=round(p_cost,2), shipping_mode=case when p_cost=0 then 'free' else 'fixed' end,
 total=subtotal-discount+round(p_cost,2) where id=p_order;
 insert into public.order_events(order_id,status,note,user_id) values(p_order,o.status,'Frete definido: R$ '||round(p_cost,2)::text,auth.uid());
end $$;

create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare
 uid uuid:=auth.uid(); o record; it record;
 staff boolean:=coalesce(public.is_staff(uid),false);
 system_cancel boolean:=uid is null and coalesce(current_setting('role',true),'') in ('none','postgres','service_role');
begin
 select * into o from public.orders where id=p_order for update;
 if not found then raise exception 'Pedido não encontrado.'; end if;
 if p_status is null then raise exception 'Status inválido.'; end if;
 if not ((staff and o.user_id<>uid) or coalesce(o.user_id=uid and o.status='pending_payment' and p_status='cancelled',false)
    or (system_cancel and o.status='pending_payment' and p_status='cancelled')) then
   raise exception 'Sem permissão para alterar este pedido.';
 end if;
 if o.status='cancelled' then raise exception 'Pedido cancelado não pode ser alterado.'; end if;
 if o.status=p_status then return; end if;
 if p_status='pending_payment' then raise exception 'O pedido não pode voltar a aguardar pagamento.'; end if;
 if p_status in ('paid','preparing','shipped','delivered') and o.status='pending_payment' then
   if p_status<>'paid' or not exists(select 1 from public.order_payment_confirmations where order_id=p_order and amount=o.total and confirmed_by=uid) then
     raise exception 'Registre a confirmação do Pix antes de avançar este pedido.';
   end if;
 end if;
 if p_status='cancelled' then
   for it in select * from public.order_items where order_id=p_order and variant_id is not null loop
     insert into public.stock_movements(variant_id,type,quantity,reason,user_id) values(it.variant_id,'return',it.quantity,'Cancelamento do pedido #'||o.number,uid);
   end loop;
   if o.coupon_code is not null then update public.coupons set used_count=greatest(used_count-1,0) where code=o.coupon_code; end if;
 end if;
 update public.orders set status=p_status where id=p_order;
 insert into public.order_events(order_id,status,note,user_id) values(p_order,p_status,nullif(trim(p_note),''),uid);
end $$;

create or replace function public.confirm_order_pix(p_order uuid,p_reference text,p_amount numeric,p_received_at timestamptz)
returns void language plpgsql security definer set search_path=public as $$
declare o record; uid uuid:=auth.uid();
begin
 if not coalesce(public.is_staff(uid),false) then raise exception 'Sem permissão para confirmar pagamentos.'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found then raise exception 'Pedido não encontrado.'; end if;
 if o.user_id=uid then raise exception 'Você não pode confirmar pagamento do próprio pedido.'; end if;
 if o.status<>'pending_payment' then raise exception 'Este pedido não aguarda pagamento.'; end if;
 if o.shipping_mode='combine' then raise exception 'Defina o frete antes de confirmar o pagamento.'; end if;
 if p_reference is null or length(trim(p_reference)) not between 6 and 120 then raise exception 'Informe a referência bancária do Pix recebido (6 a 120 caracteres).'; end if;
 if p_amount is null or p_amount<>o.total then raise exception 'O valor recebido deve corresponder ao total do pedido.'; end if;
 if p_received_at is null or p_received_at>now() or p_received_at<o.created_at then raise exception 'Informe uma data de recebimento válida para este pedido.'; end if;
 insert into public.order_payment_confirmations(order_id,bank_reference,amount,received_at,confirmed_by)
 values(p_order,trim(p_reference),p_amount,p_received_at,uid);
 perform public.set_order_status(p_order,'paid','Pix conferido manualmente no banco; recebimento registrado.');
end $$;
revoke all on function public.confirm_order_pix(uuid,text,numeric,timestamptz) from public,anon;
grant execute on function public.confirm_order_pix(uuid,text,numeric,timestamptz) to authenticated;
revoke all on function public.guard_product_prices() from public,anon,authenticated;
revoke all on function public.set_order_shipping(uuid,numeric) from public,anon;
grant execute on function public.set_order_shipping(uuid,numeric) to authenticated;
revoke all on function public.set_order_status(uuid,public.order_status,text) from public,anon;
grant execute on function public.set_order_status(uuid,public.order_status,text) to authenticated,service_role;