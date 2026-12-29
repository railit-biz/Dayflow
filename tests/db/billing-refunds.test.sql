-- 0020: 환불 기록의 권한·제약·중복 반영.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'local@example.invalid');
insert into public.billing_payments (order_id, user_id, billing, amount, status, payment_key) values
  ('pro_order_0001', '00000000-0000-0000-0000-000000000001', 'month', 3900, 'done', 'pay_1'),
  ('pro_order_0002', '00000000-0000-0000-0000-000000000001', 'month', 3900, 'done', 'pay_2'),
  ('pro_order_0003', '00000000-0000-0000-0000-000000000001', 'month', 3900, 'pending', null);

create function pg_temp.fails(p_sql text, p_state text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected % from: %', p_state, p_sql using errcode = 'ZZ999';
exception
  when sqlstate 'ZZ999' then raise;
  when others then
    if sqlstate <> p_state then raise exception 'expected % but got % (%)', p_state, sqlstate, sqlerrm; end if;
end $$;

create function pg_temp.one(p_key text, p_amount integer, p_at text default '2026-12-26T12:00:00+09:00') returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('transaction_key', p_key, 'amount', p_amount, 'reason', '고객 요청', 'canceled_at', p_at))
$$;

-- 로그인 사용자와 비로그인 사용자는 표도 함수도 쓸 수 없다.
begin;
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-000000000001';
select pg_temp.fails('select * from public.billing_refunds', '42501');
select pg_temp.fails('select refunded_amount, receipt_url from public.billing_payments', '42501');
select pg_temp.fails($q$insert into public.billing_refunds values ('t', 'pro_order_0001', 1, null, now())$q$, '42501');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0001', '[]')$q$, '42501');
rollback;
begin;
set local role anon;
select pg_temp.fails('select * from public.billing_refunds', '42501');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0001', '[]')$q$, '42501');
rollback;

do $$ begin
  assert not has_function_privilege('anon', 'public.billing_record_refunds(text, jsonb)', 'execute');
  assert not has_function_privilege('authenticated', 'public.billing_record_refunds(text, jsonb)', 'execute');
  assert has_function_privilege('service_role', 'public.billing_record_refunds(text, jsonb)', 'execute');
  assert (select relrowsecurity from pg_class where oid = 'public.billing_refunds'::regclass);
end $$;

-- 여기부터는 결제 서버(service_role)로 확인한다.
set role service_role;
do $$
declare r record; p record;
begin
  -- 부분 취소 두 번, 같은 취소의 재전송.
  select * into r from public.billing_record_refunds('pro_order_0001', pg_temp.one('c1', 1000));
  assert (r.refunded_amount, r.added) = (1000, 1), 'first partial';
  select * into r from public.billing_record_refunds('pro_order_0001', pg_temp.one('c1', 1000));
  assert (r.refunded_amount, r.added) = (1000, 0), 'duplicate is ignored';
  select * into r from public.billing_record_refunds('pro_order_0001',
    pg_temp.one('c1', 1000) || pg_temp.one('c2', 2900, '2026-12-27T12:00:00+09:00'));
  assert (r.refunded_amount, r.added) = (3900, 1), 'second partial';
  -- 먼저 일어난 취소만 담긴 늦은 요청이 합계와 시각을 되돌리지 않는다.
  select * into r from public.billing_record_refunds('pro_order_0001', pg_temp.one('c1', 1000));
  assert r.refunded_amount = 3900 and r.refunded_at = '2026-12-27T03:00:00Z', 'stale list keeps the total';
  select * into p from public.billing_payments where order_id = 'pro_order_0001';
  assert p.refunded_amount = 3900 and p.refunded_at = '2026-12-27T03:00:00Z', 'payment keeps the sum';
  assert (select sum(amount) from public.billing_refunds where order_id = 'pro_order_0001') = 3900;

  -- 빈 목록은 아무것도 바꾸지 않는다.
  select * into r from public.billing_record_refunds('pro_order_0002', '[]');
  assert r.refunded_amount = 0 and r.refunded_at is null and r.added = 0, 'empty list';
end $$;

-- 총액을 넘거나, 다른 주문·금액의 취소와 섞이거나, 승인되지 않은 결제면 전부 되돌린다.
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0002', pg_temp.one('c3', 3901))$q$, '23514');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0002', pg_temp.one('c3', 100) || pg_temp.one('c1', 1000))$q$, '23505');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0001', pg_temp.one('c1', 999))$q$, '23505');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_0003', pg_temp.one('c4', 100))$q$, '55000');
select pg_temp.fails($q$select * from public.billing_record_refunds('pro_order_9999', pg_temp.one('c5', 100))$q$, 'P0002');
do $$ begin
  assert (select count(*) from public.billing_refunds) = 2, 'nothing left behind';
  assert (select refunded_amount from public.billing_payments where order_id = 'pro_order_0002') = 0;
end $$;

-- 제약.
select pg_temp.fails($q$insert into public.billing_refunds values ('z', 'pro_order_0002', 0, null, now())$q$, '23514');
select pg_temp.fails($q$insert into public.billing_refunds values (repeat('k', 65), 'pro_order_0002', 1, null, now())$q$, '23514');
select pg_temp.fails($q$insert into public.billing_refunds values ('z', 'pro_order_9999', 1, null, now())$q$, '23503');
select pg_temp.fails($q$update public.billing_payments set refunded_amount = 3901 where order_id = 'pro_order_0001'$q$, '23514');
select pg_temp.fails($q$update public.billing_payments set refunded_amount = -1 where order_id = 'pro_order_0001'$q$, '23514');
select pg_temp.fails($q$update public.billing_payments set refunded_amount = 10 where order_id = 'pro_order_0002'$q$, '23514');
select pg_temp.fails($q$update public.billing_payments set receipt_url = 'http://receipt.invalid' where order_id = 'pro_order_0001'$q$, '23514');
update public.billing_payments set receipt_url = 'https://receipt.invalid/1' where order_id = 'pro_order_0001';
reset role;

-- 탈퇴해도 환불 기록은 남는다.
delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.billing_refunds) = 2;
  assert (select user_id is null from public.billing_payments where order_id = 'pro_order_0001');
end $$;
