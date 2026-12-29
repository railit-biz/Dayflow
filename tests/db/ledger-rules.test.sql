-- post_due_ledger_rules(): 무료 한도(3개)를 넘는 반복 거래는 멈춰 두고, 한도 안으로 들어오면 밀린 달을 기록한다.
-- 날짜는 모두 이번 달 1일(서울 기준)에서 계산한다. 한 트랜잭션이라 now() 가 바뀌지 않는다.
begin;

create function pg_temp.check_that(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception '실패: %', message; end if;
end $$;
create function pg_temp.today() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Seoul')::date $$;
-- 이번 달에서 n 달 떨어진 달의 1일.
create function pg_temp.month(n int) returns date language sql stable as
  $$ select (date_trunc('month', pg_temp.today()::timestamp) + make_interval(months => n))::date $$;
create function pg_temp.next_of(owner uuid, name text) returns date language sql stable as
  $$ select next_month from public.ledger_rules where user_id = owner and label = name $$;
-- 기록된 거래의 서울 날짜 목록.
create function pg_temp.dates_of(owner uuid, name text) returns date[] language sql stable as $$
  select coalesce(array_agg((occurred_at at time zone 'Asia/Seoul')::date order by occurred_at), '{}')
  from public.transactions where user_id = owner and description = name
$$;
create temp table runs(step text primary key, data jsonb);
grant all on runs to authenticated;

\set a '00000000-0000-4000-8000-00000000000a'
\set b '00000000-0000-4000-8000-00000000000b'
\set c '00000000-0000-4000-8000-00000000000c'
insert into auth.users(id, email) values (:'a', 'a@example.com'), (:'b', 'b@example.com'), (:'c', 'c@example.com');
update public.profiles set plan = 'pro' where id in (:'a', :'c');

-- a: Pro 일 때 예산 3개와 반복 거래 5개를 등록한다. 예산은 반복 거래 순서에 세지 않는다.
set local role authenticated;
set local "request.jwt.claim.sub" = :'a';
insert into public.ledger_rules(kind, label, category, amount, billing_day) values
  ('budget', '식비', '식비', 1000, 1), ('budget', '교통', '교통', 1000, 1), ('budget', '쇼핑', '쇼핑', 1000, 1);
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('out', '첫째', '주거', 100, 1, pg_temp.month(-2));
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('in', '둘째', '급여', 200, 1, pg_temp.month(-2));
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('out', '셋째', '주거', 300, 31, pg_temp.month(-12));
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('out', '넷째', '주거', 400, 1, pg_temp.month(-2));
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('out', '다섯째', '주거', 500, 1, pg_temp.month(-1));
set local "request.jwt.claim.sub" = :'b';
insert into public.ledger_rules(kind, label, category, amount, billing_day, next_month) values ('out', '남의 규칙', '주거', 900, 1, pg_temp.month(-1));
reset role;

-- 무료로 바뀐 뒤 실행.
update public.profiles set plan = 'free' where id = :'a';
set local role authenticated;
set local "request.jwt.claim.sub" = :'a';
insert into runs select 'free', public.post_due_ledger_rules();
reset role;

select pg_temp.check_that(pg_temp.dates_of(:'a', '첫째') = array[pg_temp.month(-2), pg_temp.month(-1), pg_temp.month(0)], '첫째 규칙은 밀린 달을 기록한다');
select pg_temp.check_that(pg_temp.dates_of(:'a', '둘째') = array[pg_temp.month(-2), pg_temp.month(-1), pg_temp.month(0)], '둘째 규칙은 밀린 달을 기록한다');
select pg_temp.check_that(pg_temp.next_of(:'a', '첫째') = pg_temp.month(1), '첫째 규칙은 다음 달로 넘어간다');
select pg_temp.check_that(pg_temp.next_of(:'a', '둘째') = pg_temp.month(1), '둘째 규칙은 다음 달로 넘어간다');

-- 31일 규칙은 달마다 말일로 맞춘다. 지난 12달에는 2월과 30일까지인 달이 늘 들어 있다.
select pg_temp.check_that(pg_temp.dates_of(:'a', '셋째') = (
  select array_agg(pg_temp.month(n + 1) - 1 order by n) from generate_series(-12, 0) n where pg_temp.month(n + 1) - 1 <= pg_temp.today()
), '31일 규칙은 짧은 달의 말일에 기록한다');
select pg_temp.check_that(pg_temp.next_of(:'a', '셋째') =
  case when pg_temp.today() = pg_temp.month(1) - 1 then pg_temp.month(1) else pg_temp.month(0) end, '31일 규칙은 말일 전이면 이번 달에 머문다');

select pg_temp.check_that(pg_temp.dates_of(:'a', '넷째') = '{}', '한도를 넘은 규칙은 거래를 만들지 않는다');
select pg_temp.check_that(pg_temp.next_of(:'a', '넷째') = pg_temp.month(-2), '한도를 넘은 넷째 규칙은 next_month 를 유지한다');
select pg_temp.check_that(pg_temp.next_of(:'a', '다섯째') = pg_temp.month(-1), '한도를 넘은 다섯째 규칙은 next_month 를 유지한다');

-- 반환 형식: 새로 만든 거래만 담는다.
select pg_temp.check_that(jsonb_array_length(data) = (select count(*) from public.transactions where user_id = :'a'), '만든 거래를 모두 돌려준다')
  from runs where step = 'free';
select pg_temp.check_that(
  (data->0) - 'id' = jsonb_build_object('date', pg_temp.month(-2), 'time', '00:00', 'type', 'out', 'label', '첫째', 'cat', '주거', 'amount', -100)
  and exists (select 1 from public.transactions where id = (data->0->>'id')::uuid), '반환 형식을 유지한다') from runs where step = 'free';

-- 다시 실행해도 그대로이고, 삭제한 거래를 다시 만들지 않는다.
set local role authenticated;
delete from public.transactions where description = '첫째' and occurred_at < (pg_temp.month(-1)::timestamp at time zone 'Asia/Seoul');
insert into runs select 'again', public.post_due_ledger_rules();
reset role;
select pg_temp.check_that(data = '[]', '두 번째 실행은 아무것도 만들지 않는다') from runs where step = 'again';
select pg_temp.check_that(pg_temp.dates_of(:'a', '첫째') = array[pg_temp.month(-1), pg_temp.month(0)], '삭제한 거래를 다시 만들지 않는다');
select pg_temp.check_that(pg_temp.next_of(:'a', '넷째') = pg_temp.month(-2), '여러 번 실행해도 넷째 규칙은 멈춰 있다');

-- Pro 로 돌아오면 밀린 달을 한꺼번에 기록한다.
savepoint paused;
update public.profiles set plan = 'pro' where id = :'a';
set local role authenticated;
insert into runs select 'pro', public.post_due_ledger_rules();
insert into runs select 'pro again', public.post_due_ledger_rules();
reset role;
select pg_temp.check_that(pg_temp.dates_of(:'a', '넷째') = array[pg_temp.month(-2), pg_temp.month(-1), pg_temp.month(0)], 'Pro 복귀 후 넷째 규칙의 밀린 달을 기록한다');
select pg_temp.check_that(pg_temp.dates_of(:'a', '다섯째') = array[pg_temp.month(-1), pg_temp.month(0)], 'Pro 복귀 후 다섯째 규칙의 밀린 달을 기록한다');
select pg_temp.check_that(pg_temp.next_of(:'a', '넷째') = pg_temp.month(1), 'Pro 복귀 후 넷째 규칙이 다음 달로 넘어간다');
select pg_temp.check_that(data = '[]', 'Pro 복귀 후 다시 실행해도 중복이 없다') from runs where step = 'pro again';
rollback to savepoint paused;

-- 앞 규칙을 지우면 넷째만 한도 안으로 들어온다.
set local role authenticated;
delete from public.ledger_rules where label = '둘째';
insert into runs select 'deleted', public.post_due_ledger_rules();
insert into runs select 'deleted again', public.post_due_ledger_rules();
reset role;
select pg_temp.check_that(pg_temp.dates_of(:'a', '넷째') = array[pg_temp.month(-2), pg_temp.month(-1), pg_temp.month(0)], '앞 규칙 삭제 후 넷째 규칙의 밀린 달을 기록한다');
select pg_temp.check_that(pg_temp.dates_of(:'a', '다섯째') = '{}' and pg_temp.next_of(:'a', '다섯째') = pg_temp.month(-1), '앞 규칙 삭제 후에도 다섯째 규칙은 멈춰 있다');
select pg_temp.check_that(cardinality(pg_temp.dates_of(:'a', '둘째')) = 3, '지운 규칙이 만든 거래는 남는다');
select pg_temp.check_that(data = '[]', '앞 규칙 삭제 후 다시 실행해도 중복이 없다') from runs where step = 'deleted again';

-- 다른 사용자의 규칙은 건드리지 않고, 그 사용자의 순서에도 영향을 주지 않는다.
select pg_temp.check_that(pg_temp.next_of(:'b', '남의 규칙') = pg_temp.month(-1)
  and not exists (select 1 from public.transactions where user_id = :'b'), '다른 사용자의 규칙은 그대로다');
set local role authenticated;
set local "request.jwt.claim.sub" = :'b';
insert into runs select 'other', public.post_due_ledger_rules();
reset role;
select pg_temp.check_that(pg_temp.dates_of(:'b', '남의 규칙') = array[pg_temp.month(-1), pg_temp.month(0)], '다른 사용자는 자기 규칙을 기록한다');

-- 등록 시각이 같으면 id 순서로 센다.
insert into public.ledger_rules(id, user_id, kind, label, category, amount, billing_day, next_month, created_at)
  select ('00000000-0000-4000-8000-00000000010' || n)::uuid, :'c', 'out', '규칙' || n, '주거', n, 1, pg_temp.month(0), now()
  from generate_series(4, 1, -1) n;
update public.profiles set plan = 'free' where id = :'c';
set local role authenticated;
set local "request.jwt.claim.sub" = :'c';
insert into runs select 'tie', public.post_due_ledger_rules();
reset role;
select pg_temp.check_that((select array_agg(label order by id) from public.ledger_rules where user_id = :'c' and next_month = pg_temp.month(0)) = array['규칙4'], '등록 시각이 같으면 id 가 가장 뒤인 규칙만 멈춘다');

-- 권한과 함수 속성.
select pg_temp.check_that(has_function_privilege('authenticated', 'public.post_due_ledger_rules()', 'execute')
  and not has_function_privilege('anon', 'public.post_due_ledger_rules()', 'execute')
  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) g where p.oid = 'public.post_due_ledger_rules()'::regprocedure and g.grantee = 0),
  '로그인 사용자만 실행할 수 있다');
select pg_temp.check_that(not prosecdef and proconfig = array['search_path=""'], 'security invoker 와 빈 search_path 를 유지한다')
  from pg_proc where oid = 'public.post_due_ledger_rules()'::regprocedure;

rollback;
