create type public.coupon_kind as enum ('percent','fixed');

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and length(code) between 3 and 30),
  kind public.coupon_kind not null default 'percent',
  value numeric(10,2) not null check (value > 0),
  min_subtotal numeric(10,2) not null default 0 check (min_subtotal >= 0),
  max_uses int check (max_uses is null or max_uses > 0),
  used_count int not null default 0 check (used_count >= 0),
  once_per_customer boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupons_percent_max check (kind <> 'percent' or value <= 100)
);
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;
create policy "staff manage" on public.coupons for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists discount numeric(10,2) not null default 0;

-- Validates a coupon for a buyer and subtotal; raises a friendly error when it can't be used.
create or replace function public.resolve_coupon(p_code text, p_subtotal numeric, p_user uuid)
returns table(coupon_id uuid, code text, discount numeric)
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons;
begin
  select * into c from public.coupons where coupons.code = upper(trim(p_code));
  if not found or not c.active then raise exception 'Cupom inválido.'; end if;
  if c.starts_at is not null and now() < c.starts_at then raise exception 'Este cupom ainda não está valendo.'; end if;
  if c.ends_at is not null and now() > c.ends_at then raise exception 'Este cupom expirou.'; end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then raise exception 'Este cupom já foi totalmente utilizado.'; end if;
  if p_subtotal < c.min_subtotal then
    raise exception 'Este cupom vale para compras a partir de R$ %.', replace(to_char(c.min_subtotal, 'FM999999990.00'), '.', ',');
  end if;
  if c.once_per_customer and exists (
    select 1 from public.orders o where o.user_id = p_user and o.coupon_code = c.code and o.status <> 'cancelled'
  ) then raise exception 'Você já usou este cupom.'; end if;
  return query select c.id, c.code,
    least(p_subtotal, case when c.kind = 'percent' then round(p_subtotal * c.value / 100, 2) else c.value end)::numeric;
end $$;
revoke all on function public.resolve_coupon(text, numeric, uuid) from public, anon, authenticated;

-- Checkout preview: what the coupon would discount on this subtotal.
create or replace function public.check_coupon(p_code text, p_subtotal numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  if auth.uid() is null then raise exception 'Faça login para usar cupons.'; end if;
  select * into r from public.resolve_coupon(p_code, p_subtotal, auth.uid());
  return jsonb_build_object('code', r.code, 'discount', r.discount);
end $$;
revoke all on function public.check_coupon(text, numeric) from public, anon;
grant execute on function public.check_coupon(text, numeric) to authenticated;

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

  update public.orders set subtotal = sub, discount = disc, coupon_code = ccode,
    total = sub - disc + shipping_cost where id = oid;
  insert into public.order_events(order_id, status, note, user_id)
    values (oid, 'pending_payment', case when ccode is null then 'Pedido criado' else 'Pedido criado com cupom ' || ccode end, uid);
  return oid;
end $$;

create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  o record;
  it record;
  staff boolean := public.is_staff(uid);
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if not staff and not (o.user_id = uid and o.status = 'pending_payment' and p_status = 'cancelled') then
    raise exception 'Sem permissão para alterar este pedido.';
  end if;
  if o.status = 'cancelled' then raise exception 'Pedido cancelado não pode ser alterado.'; end if;
  if o.status = p_status then return; end if;

  if p_status = 'cancelled' then
    for it in select * from public.order_items where order_id = p_order and variant_id is not null loop
      insert into public.stock_movements(variant_id, type, quantity, reason, user_id)
        values (it.variant_id, 'return', it.quantity, 'Cancelamento do pedido #' || o.number, uid);
    end loop;
    if o.coupon_code is not null then
      update public.coupons set used_count = greatest(used_count - 1, 0) where code = o.coupon_code;
    end if;
  end if;

  update public.orders set status = p_status where id = p_order;
  insert into public.order_events(order_id, status, note, user_id) values (p_order, p_status, nullif(trim(p_note),''), uid);
end $$;