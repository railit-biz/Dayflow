-- 0023: 해지 예약. 결과를 기다리는 동안에만 남고, 예약을 빠뜨린 결과 반영은 DB 가 막는다.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'local-1@example.invalid');
insert into public.billing_subscriptions (user_id, customer_key, billing, status, billing_key, current_period_end, next_charge_at, pending_order_id) values
  ('00000000-0000-0000-0000-000000000001', 'customer-key-0000-0000-0001', 'month', 'active', 'key', '2026-12-26T00:00:00Z', '2026-12-26T00:00:00Z', 'pro_order_0001');

do $$ begin
  assert not has_column_privilege('authenticated', 'public.billing_subscriptions', 'cancel_requested_at', 'SELECT,UPDATE');
  assert not has_column_privilege('anon', 'public.billing_subscriptions', 'cancel_requested_at', 'SELECT,UPDATE');
end $$;

set role service_role;
do $$
declare changed integer;
begin
  update public.billing_subscriptions set cancel_requested_at = '2026-12-26T01:00:00.123Z'
   where pending_order_id = 'pro_order_0001' and cancel_requested_at is null;
  get diagnostics changed = row_count;
  assert changed = 1, 'reserved';

  -- 예약 전에 읽은 실행의 반영은 조건에 걸려 바꾸지 못한다.
  update public.billing_subscriptions set status = 'active', pending_order_id = null
   where pending_order_id = 'pro_order_0001' and cancel_requested_at is null;
  get diagnostics changed = row_count;
  assert changed = 0, 'stale result';

  -- 조건을 빠뜨려도 제약이 막는다.
  begin
    update public.billing_subscriptions set status = 'active', pending_order_id = null where pending_order_id = 'pro_order_0001';
    raise exception 'must fail';
  exception when check_violation then null;
  end;

  -- 결과와 해지를 한 번에 반영한다.
  update public.billing_subscriptions
     set status = 'canceled', current_period_end = '2027-01-26T00:00:00Z', next_charge_at = null, billing_key = null,
         pending_order_id = null, cancel_requested_at = null
   where pending_order_id = 'pro_order_0001' and cancel_requested_at = '2026-12-26T01:00:00.123+00:00';
  get diagnostics changed = row_count;
  assert changed = 1, 'settled';

  -- 기다리는 결과가 없으면 예약할 수 없다.
  begin
    update public.billing_subscriptions set cancel_requested_at = now();
    raise exception 'must fail';
  exception when check_violation then null;
  end;
end $$;
reset role;
