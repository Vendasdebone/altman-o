create type public.order_status as enum ('pending_payment','paid','preparing','shipped','delivered','cancelled');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  user_id uuid not null,
  status public.order_status not null default 'pending_payment',
  customer_name text not null,
  customer_email text,
  customer_phone text not null,
  cep text not null, street text not null, address_number text not null, complement text,
  district text, city text not null, state text not null,
  notes text,
  subtotal numeric(10,2) not null default 0,
  shipping_cost numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  tracking_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();
create index orders_user_idx on public.orders(user_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  color_name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity int not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items(order_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  user_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events(order_id, created_at);

grant select on public.orders to authenticated;
grant update (tracking_code, notes) on public.orders to authenticated;
grant all on public.orders to service_role;
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
grant select on public.order_events to authenticated;
grant all on public.order_events to service_role;

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

create policy "own or staff read" on public.orders for select to authenticated
  using (user_id = auth.uid() or public.is_staff(auth.uid()));
create policy "staff update" on public.orders for update to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "own or staff read" on public.order_items for select to authenticated
  using (exists(select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_staff(auth.uid()))));
create policy "own or staff read" on public.order_events for select to authenticated
  using (exists(select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_staff(auth.uid()))));

-- Places an order: prices come from the database, stock is taken through sale movements.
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

  update public.orders set subtotal = sub, total = sub + shipping_cost where id = oid;
  insert into public.order_events(order_id, status, note, user_id) values (oid, 'pending_payment', 'Pedido criado', uid);
  return oid;
end $$;

-- Changes order status. Staff can move any non-cancelled order; customers can only cancel
-- their own order while it awaits payment. Cancelling returns the items to stock.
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
  end if;

  update public.orders set status = p_status where id = p_order;
  insert into public.order_events(order_id, status, note, user_id) values (p_order, p_status, nullif(trim(p_note),''), uid);
end $$;

revoke all on function public.place_order(jsonb, jsonb) from public, anon;
grant execute on function public.place_order(jsonb, jsonb) to authenticated;
revoke all on function public.set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text) to authenticated;