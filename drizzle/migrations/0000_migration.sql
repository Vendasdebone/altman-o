create type public.app_role as enum ('admin','employee','customer');
create type public.product_status as enum ('available','sold_out','coming_soon','hidden');
create type public.stock_movement_type as enum ('entry','purchase','adjustment','loss','sale','return');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text, cpf text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null, unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
create or replace function public.is_staff(_user_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id=_user_id and role in ('admin','employee')) $$;

create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff(auth.uid()));
create policy "own profile write" on public.profiles for update to authenticated using (id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles(user_id, role) values (new.id,'admin');
  else
    insert into public.user_roles(user_id, role) values (new.id,'customer');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique,
  parent_id uuid references public.categories(id) on delete cascade,
  sort_order int not null default 0, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, logo_url text, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null, document text, email text, phone text, contact_name text, notes text,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique, description text,
  brand_id uuid references public.brands(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  price numeric(10,2) not null default 0 check (price >= 0),
  promo_price numeric(10,2) check (promo_price >= 0),
  cost numeric(10,2) not null default 0 check (cost >= 0),
  sku text unique, barcode text,
  weight_g int, length_cm numeric(6,1), width_cm numeric(6,1), height_cm numeric(6,1),
  status product_status not null default 'available',
  featured boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color_name text not null, color_hex text, size text, sku text unique,
  stock int not null default 0 check (stock >= 0),
  low_stock_threshold int not null default 3,
  created_at timestamptz not null default now()
);
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null, path text, sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  type stock_movement_type not null,
  quantity int not null check (quantity <> 0),
  reason text, user_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create or replace function public.apply_stock_movement() returns trigger
language plpgsql security definer set search_path = public as $$
declare cur int;
begin
  select stock into cur from public.product_variants where id = new.variant_id for update;
  if cur + new.quantity < 0 then
    raise exception 'Estoque insuficiente (disponível: %)', cur;
  end if;
  update public.product_variants set stock = cur + new.quantity where id = new.variant_id;
  return new;
end $$;
create trigger stock_movements_apply before insert on public.stock_movements for each row execute function public.apply_stock_movement();

do $$ declare t text; begin
  foreach t in array array['categories','brands','products','product_variants','product_images'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff manage" on public.%I for all to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()))', t);
  end loop;
end $$;
create policy "public read" on public.categories for select to anon, authenticated using (active);
create policy "public read" on public.brands for select to anon, authenticated using (active);
create policy "public read" on public.products for select to anon, authenticated using (status <> 'hidden');
create policy "public read" on public.product_variants for select to anon, authenticated using (exists(select 1 from public.products p where p.id=product_id and p.status <> 'hidden'));
create policy "public read" on public.product_images for select to anon, authenticated using (exists(select 1 from public.products p where p.id=product_id and p.status <> 'hidden'));

grant select, insert on public.suppliers to authenticated; grant update, delete on public.suppliers to authenticated;
grant all on public.suppliers to service_role;
alter table public.suppliers enable row level security;
create policy "staff manage" on public.suppliers for all to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

grant select, insert on public.stock_movements to authenticated;
grant all on public.stock_movements to service_role;
alter table public.stock_movements enable row level security;
create policy "staff read" on public.stock_movements for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff insert" on public.stock_movements for insert to authenticated with check (public.is_staff(auth.uid()) and user_id = auth.uid());

create policy "staff read images" on storage.objects for select using (bucket_id = 'products');
create policy "staff upload images" on storage.objects for insert to authenticated with check (bucket_id='products' and public.is_staff(auth.uid()));
create policy "staff delete images" on storage.objects for delete to authenticated using (bucket_id='products' and public.is_staff(auth.uid()));