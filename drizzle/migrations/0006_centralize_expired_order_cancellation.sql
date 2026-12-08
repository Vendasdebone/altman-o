create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  o record;
  it record;
  staff boolean := coalesce(public.is_staff(uid), false);
  system_cancel boolean := uid is null and coalesce(current_setting('role', true), '') in ('none', 'postgres', 'service_role');
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if not staff and not coalesce(
    (o.user_id = uid and o.status = 'pending_payment' and p_status = 'cancelled')
    or (system_cancel and o.status = 'pending_payment' and p_status = 'cancelled'), false) then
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
  insert into public.order_events(order_id, status, note, user_id)
    values (p_order, p_status, nullif(trim(p_note), ''), uid);
end $$;
revoke all on function public.set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text) to authenticated, service_role;

create or replace function public.cancel_expired_orders()
returns int language plpgsql security definer set search_path = public as $$
declare hrs int; o record; n int := 0;
begin
  select auto_cancel_hours into hrs from public.store_settings where id;
  if hrs is null then return 0; end if;
  for o in select id from public.orders
    where status = 'pending_payment' and created_at < now() - make_interval(hours => hrs)
    for update skip locked
  loop
    perform public.set_order_status(o.id, 'cancelled', 'Cancelado automaticamente: pagamento não confirmado em ' || hrs || ' horas');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.cancel_expired_orders() from public, anon, authenticated;
grant execute on function public.cancel_expired_orders() to service_role;