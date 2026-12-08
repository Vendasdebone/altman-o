alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

-- Users may edit only their own personal fields, never the stored e-mail.
revoke insert, update on public.profiles from authenticated;
grant insert (id, full_name, phone, cpf) on public.profiles to authenticated;
grant update (full_name, phone, cpf) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email) values (new.id, new.raw_user_meta_data->>'full_name', new.email);
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles(user_id, role) values (new.id,'admin');
  else
    insert into public.user_roles(user_id, role) values (new.id,'customer');
  end if;
  return new;
end $$;

create or replace function public.admin_list_team()
returns table(user_id uuid, email text, full_name text, role public.app_role)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Apenas administradores podem ver a equipe.'; end if;
  return query
    select r.user_id, coalesce(p.email, u.email)::text, p.full_name, r.role
    from public.user_roles r
    left join public.profiles p on p.id = r.user_id
    left join auth.users u on u.id = r.user_id
    where r.role in ('admin','employee')
    order by r.role, p.full_name nulls last;
end $$;

create or replace function public.admin_set_role(p_email text, p_role public.app_role)
returns void language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Apenas administradores podem alterar acessos.'; end if;
  select id into target from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Nenhuma conta encontrada com este e-mail. A pessoa precisa se cadastrar na loja primeiro.'; end if;
  if target = auth.uid() and p_role <> 'admin' then raise exception 'Você não pode remover seu próprio acesso de administrador.'; end if;
  if p_role <> 'admin' and public.has_role(target, 'admin')
     and (select count(*) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'A loja precisa ter pelo menos um administrador.';
  end if;
  delete from public.user_roles where user_id = target;
  insert into public.user_roles(user_id, role) values (target, p_role);
end $$;

create or replace function public.staff_list_customers()
returns table(user_id uuid, email text, full_name text, phone text, created_at timestamptz,
              orders_count bigint, paid_total numeric, last_order_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'Acesso restrito à equipe.'; end if;
  return query
    select p.id, coalesce(p.email, u.email)::text, p.full_name, p.phone, p.created_at,
      count(o.id) filter (where o.status <> 'cancelled'),
      coalesce(sum(o.total) filter (where o.status in ('paid','preparing','shipped','delivered')), 0)::numeric,
      max(o.created_at)
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.orders o on o.user_id = p.id
    where not public.is_staff(p.id)
    group by p.id, p.email, u.email, p.full_name, p.phone, p.created_at
    order by max(o.created_at) desc nulls last, p.created_at desc;
end $$;

revoke all on function public.admin_list_team() from public, anon;
revoke all on function public.admin_set_role(text, public.app_role) from public, anon;
revoke all on function public.staff_list_customers() from public, anon;
grant execute on function public.admin_list_team() to authenticated;
grant execute on function public.admin_set_role(text, public.app_role) to authenticated;
grant execute on function public.staff_list_customers() to authenticated;