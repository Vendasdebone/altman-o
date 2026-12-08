create table public.store_settings (
  id boolean primary key default true check (id),
  whatsapp text,
  instagram text,
  contact_email text,
  announcement text,
  pix_key text,
  pix_key_type text check (pix_key_type in ('cpf','cnpj','phone','email','random')),
  pix_name text,
  pix_city text,
  shipping_mode text not null default 'combine' check (shipping_mode in ('combine','fixed')),
  shipping_fixed numeric(10,2) not null default 0 check (shipping_fixed >= 0),
  free_shipping_min numeric(10,2) check (free_shipping_min is null or free_shipping_min > 0),
  about text,
  exchange_policy text,
  privacy_policy text,
  updated_at timestamptz not null default now()
);
-- The single settings row the store reads; created with the table.
insert into public.store_settings(id) values (true);
create trigger store_settings_touch before update on public.store_settings for each row execute function public.touch_updated_at();

grant select on public.store_settings to anon, authenticated;
grant update on public.store_settings to authenticated;
grant all on public.store_settings to service_role;
alter table public.store_settings enable row level security;
create policy "public read" on public.store_settings for select to anon, authenticated using (true);
create policy "admin update" on public.store_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

alter table public.orders add column if not exists shipping_mode text not null default 'combine'
  check (shipping_mode in ('combine','fixed','free'));

-- Shipping for an order amount (after discount), from the store settings.
create or replace function public.shipping_quote(p_amount numeric)
returns jsonb language sql stable security definer set search_path = public as $$
  select case
    when s.shipping_mode = 'combine' then jsonb_build_object('mode','combine','cost',0)
    when s.shipping_fixed = 0 or (s.free_shipping_min is not null and p_amount >= s.free_shipping_min)
      then jsonb_build_object('mode','free','cost',0)
    else jsonb_build_object('mode','fixed','cost',s.shipping_fixed)
  end
  from public.store_settings s where s.id
$$;
revoke all on function public.shipping_quote(numeric) from public;
grant execute on function public.shipping_quote(numeric) to anon, authenticated;

create or replace function public.place_order(p_items jsonb, p_customer jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  oid uuid;
  onum bigint;
  it jsonb;
  v record;
  q int;
  unit numeric(10,2);
  sub numeric(10,2) := 0;
  cp record;
  disc numeric(10,2) := 0;
  ccode text;
  ship jsonb;
begin
  if uid is null then raise exception 'Faça login para finalizar o pedido.'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Seu carrinho está vazio.'; end if;
  if coalesce(trim(p_customer->>'name'),'') = '' or coalesce(trim(p_customer->>'phone'),'') = ''
     or coalesce(trim(p_customer->>'cep'),'') = '' or coalesce(trim(p_customer->>'street'),'') = ''
     or coalesce(trim(p_customer->>'number'),'') = '' or coalesce(trim(p_customer->>'city'),'') = ''
     or coalesce(trim(p_customer->>'state'),'') = '' then
    raise exception 'Preencha nome, telefone e endereço completo.';
  end if;

  insert into public.orders(user_id, customer_name, customer_email, customer_phone, cep, street, address_number,
    complement, district, city, state, notes)
  values (uid, trim(p_customer->>'name'), (select email from auth.users where id = uid), trim(p_customer->>'phone'),
    trim(p_customer->>'cep'), trim(p_customer->>'street'), trim(p_customer->>'number'),
    nullif(trim(p_customer->>'complement'),''), nullif(trim(p_customer->>'district'),''),
    trim(p_customer->>'city'), upper(trim(p_customer->>'state')), nullif(trim(p_customer->>'notes'),''))
  returning id, number into oid, onum;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'quantity')::int;
    if q is null or q < 1 or q > 20 then raise exception 'Quantidade inválida.'; end if;
    select pv.id, pv.color_name, pv.stock, p.id as product_id, p.name, p.price, p.promo_price, p.status
      into v
      from public.product_variants pv join public.products p on p.id = pv.product_id
      where pv.id = (it->>'variant_id')::uuid
      for update of pv;
    if not found then raise exception 'Um dos produtos do carrinho não existe mais.'; end if;
    if v.status <> 'available' then raise exception '% não está disponível para compra.', v.name; end if;
    if v.stock < q then raise exception 'Estoque insuficiente de % (%): restam %.', v.name, v.color_name, v.stock; end if;
    unit := coalesce(v.promo_price, v.price);
    insert into public.order_items(order_id, product_id, variant_id, product_name, color_name, unit_price, quantity)
      values (oid, v.product_id, v.id, v.name, v.color_name, unit, q);
    insert into public.stock_movements(variant_id, type, quantity, reason, user_id)
      values (v.id, 'sale', -q, 'Pedido #' || onum, uid);
    sub := sub + unit * q;
  end loop;

  if coalesce(trim(p_customer->>'coupon'),'') <> '' then
    perform 1 from public.coupons where coupons.code = upper(trim(p_customer->>'coupon')) for update;
    select * into cp from public.resolve_coupon(p_customer->>'coupon', sub, uid);
    update public.coupons set used_count = used_count + 1 where id = cp.coupon_id;
    disc := cp.discount;
    ccode := cp.code;
  end if;

  ship := public.shipping_quote(sub - disc);

  update public.orders set subtotal = sub, discount = disc, coupon_code = ccode,
    shipping_mode = ship->>'mode', shipping_cost = (ship->>'cost')::numeric,
    total = sub - disc + (ship->>'cost')::numeric where id = oid;
  insert into public.order_events(order_id, status, note, user_id)
    values (oid, 'pending_payment', case when ccode is null then 'Pedido criado' else 'Pedido criado com cupom ' || ccode end, uid);
  return oid;
end $$;

-- Staff set the agreed shipping on an order awaiting payment; the total is recalculated.
create or replace function public.set_order_shipping(p_order uuid, p_cost numeric)
returns void language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not public.is_staff(auth.uid()) then raise exception 'Sem permissão para alterar este pedido.'; end if;
  if p_cost is null or p_cost < 0 or p_cost > 10000 then raise exception 'Valor de frete inválido.'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if o.status <> 'pending_payment' then raise exception 'O frete só pode ser alterado enquanto o pedido aguarda pagamento.'; end if;
  update public.orders set shipping_cost = round(p_cost, 2),
    shipping_mode = case when p_cost = 0 then 'free' else 'fixed' end,
    total = subtotal - discount + round(p_cost, 2)
  where id = p_order;
  insert into public.order_events(order_id, status, note, user_id)
    values (p_order, o.status, 'Frete definido: ' || case when p_cost = 0 then 'grátis' else 'R$ ' || replace(to_char(p_cost, 'FM999990.00'), '.', ',') end, auth.uid());
end $$;
revoke all on function public.set_order_shipping(uuid, numeric) from public, anon;
grant execute on function public.set_order_shipping(uuid, numeric) to authenticated;