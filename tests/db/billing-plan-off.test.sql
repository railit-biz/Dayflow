-- 0022: 내리지 못한 플랜 기록. 끝난 시각보다 늦은 플랜 변경은 덮지 않는다.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'local-1@example.invalid'),
  ('00000000-0000-0000-0000-000000000002', 'local-2@example.invalid'),
  ('00000000-0000-0000-0000-000000000003', 'local-3@example.invalid');
insert into public.profiles (id) select id from auth.users on conflict do nothing;
-- 1: 플랜을 내리지 못한 구독. 2: 끝난 뒤 다른 경로로 Pro 를 받았다. 3: 남은 일이 없는 만료 구독.
update public.profiles set plan = 'pro', plan_updated_at = case id
  when '00000000-0000-0000-0000-000000000002' then '2026-12-27T00:00:00Z'::timestamptz
  else '2026-12-23T00:00:00Z'::timestamptz end;
insert into public.billing_subscriptions (user_id, customer_key, status, current_period_end, plan_off_at) values
  ('00000000-0000-0000-0000-000000000001', 'customer-key-0000-0000-0001', 'expired', '2026-12-26T00:00:00Z', '2026-12-26T00:00:00Z'),
  ('00000000-0000-0000-0000-000000000002', 'customer-key-0000-0000-0002', 'expired', '2026-12-26T00:00:00Z', '2026-12-26T00:00:00Z'),
  ('00000000-0000-0000-0000-000000000003', 'customer-key-0000-0000-0003', 'expired', '2026-12-26T00:00:00Z', null);

-- 로그인한 사용자는 이 열도 읽거나 바꿀 수 없다.
do $$ begin
  assert not has_column_privilege('authenticated', 'public.billing_subscriptions', 'plan_off_at', 'SELECT,UPDATE');
  assert not has_column_privilege('anon', 'public.billing_subscriptions', 'plan_off_at', 'SELECT,UPDATE');
end $$;

set role service_role;
do $$
declare changed integer;
begin
  assert (select array_agg(right(user_id::text, 1) order by user_id) from public.billing_subscriptions
    where (status = 'canceled' and current_period_end <= now()) or plan_off_at is not null) = array['1', '2'];
  -- setUserPlan() 과 같은 조건부 갱신.
  update public.profiles p set plan = 'free', plan_updated_at = s.plan_off_at
    from public.billing_subscriptions s
   where s.user_id = p.id and s.plan_off_at is not null
     and (p.plan_updated_at is null or p.plan_updated_at <= s.plan_off_at);
  get diagnostics changed = row_count;
  assert changed = 1;
  assert (select plan from public.profiles where id = '00000000-0000-0000-0000-000000000001') = 'free';
  assert (select plan from public.profiles where id = '00000000-0000-0000-0000-000000000002') = 'pro', 'newer plan stays';
  assert (select plan from public.profiles where id = '00000000-0000-0000-0000-000000000003') = 'pro', 'nothing owed';
  -- 기록한 시각이 그대로일 때만 비운다.
  update public.billing_subscriptions set plan_off_at = null
   where user_id = '00000000-0000-0000-0000-000000000001' and plan_off_at = '2026-12-26T00:00:00.000Z';
  get diagnostics changed = row_count;
  assert changed = 1;
end $$;
reset role;
