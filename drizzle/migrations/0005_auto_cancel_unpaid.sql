alter table public.store_settings add column if not exists auto_cancel_hours int
  check (auto_cancel_hours is null or auto_cancel_hours between 1 and 720);

-- Cancels orders still awaiting payment after the configured number of hours; items return to stock.
create or replace function public.cancel_expired_orders()
returns int language plpgsql security definer set search_path = public as $$
declare
  hrs int;
  o record;
  it record;
  n int := 0;
begin
  select auto_cancel_hours into hrs from public.store_settings where id;
  if hrs is null then return 0; end if;
  for o in
    select * from public.orders
    where status = 'pending_payment' and created_at < now() - make_interval(hours => hrs)
    for update skip locked
  loop
    for it in select * from public.order_items where order_id = o.id and variant_id is not null loop
      insert into public.stock_movements(variant_id, type, quantity, reason, user_id)
        values (it.variant_id, 'return', it.quantity, 'Cancelamento automático do pedido #' || o.number, null);
    end loop;
    if o.coupon_code is not null then
      update public.coupons set used_count = greatest(used_count - 1, 0) where code = o.coupon_code;
    end if;
    update public.orders set status = 'cancelled' where id = o.id;
    insert into public.order_events(order_id, status, note, user_id)
      values (o.id, 'cancelled', 'Cancelado automaticamente: pagamento não confirmado em ' || hrs || ' horas', null);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.cancel_expired_orders() from public, anon, authenticated;

create extension if not exists pg_cron;