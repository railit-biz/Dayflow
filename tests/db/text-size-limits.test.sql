-- 0024: 사용자가 직접 쓰는 글자 열의 크기 상한. 한도까지는 저장되고, 넘으면 "<표>_<열>_size" 제약으로 막힌다.
begin;

create function pg_temp.check_that(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception '실패: %', message; end if;
end $$;
-- 문을 실행해 걸린 제약 이름을 돌려준다. 저장되면 null.
create function pg_temp.blocked_by(statement text) returns text language plpgsql as $$
declare name text;
begin
  execute statement;
  return null;
exception when check_violation then
  get stacked diagnostics name = constraint_name;
  return name;
end $$;

\set a '00000000-0000-4000-8000-00000000000a'
insert into auth.users(id, email) values (:'a', 'a@example.com');
insert into public.ledger_rules(user_id, kind, label, category, amount, billing_day) values (:'a', 'out', '월세', '주거', 1, 1);
insert into public.category_rules(user_id, kind, party, category) values (:'a', 'out', '가게', '식비');
insert into public.savings_goals(user_id, name, target, deadline) values (:'a', '여행', 1, '2030-01-01');

-- 정책으로 사용자가 쓸 수 있는 표의 text·text[]·jsonb 열은 빠짐없이 check 가 있어야 한다.
select pg_temp.check_that(missing is null, '크기나 값의 제한이 없는 열: ' || missing) from (
  select string_agg(c.relname || '.' || a.attname, ', ') as missing
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and a.atttypid in ('text'::regtype, 'text[]'::regtype, 'jsonb'::regtype)
    and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polcmd <> 'r')
    and (has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT') or has_column_privilege('authenticated', c.oid, a.attnum, 'UPDATE'))
    and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'c' and a.attnum = any(k.conkey))
) t;

set local role authenticated;
set local "request.jwt.claim.sub" = :'a';

-- 새 행: 한도와 한도 + 1.
create temp table cases(statement text, max_length int, constraint_name text);
insert into cases values
  ('insert into public.notes(user_id, body) values (auth.uid(), repeat(''가'', %s))', 500000, 'notes_body_size'),
  ('insert into public.notes(user_id, title) values (auth.uid(), repeat(''가'', %s))', 500, 'notes_title_size'),
  ('insert into public.notes(user_id, folder) values (auth.uid(), repeat(''가'', %s))', 500, 'notes_folder_size'),
  ('insert into public.notes(user_id, tags) values (auth.uid(), array_fill(''가''::text, array[%s]))', 200, 'notes_tags_size'),
  ('insert into public.notes(user_id, tags) values (auth.uid(), array[repeat(''가'', %s)])', 10000, 'notes_tags_size'),
  ('insert into public.checklist_items(user_id, content) values (auth.uid(), repeat(''가'', %s))', 5000, 'checklist_items_content_size'),
  ('insert into public.pinned_info(user_id, label, value) values (auth.uid(), '''', repeat(''가'', %s))', 5000, 'pinned_info_value_size'),
  ('insert into public.transactions(user_id, kind, amount, memo) values (auth.uid(), ''expense'', 1, repeat(''가'', %s))', 10000, 'transactions_memo_size'),
  ('insert into public.transactions(user_id, kind, amount, description) values (auth.uid(), ''expense'', 1, repeat(''가'', %s))', 500, 'transactions_description_size'),
  ('insert into public.transactions(user_id, kind, amount, counterparty) values (auth.uid(), ''expense'', 1, repeat(''가'', %s))', 500, 'transactions_counterparty_size'),
  ('insert into public.calendar_events(user_id, title, starts_at) values (auth.uid(), repeat(''가'', %s), now())', 500, 'calendar_events_title_size'),
  ('insert into public.calendar_events(user_id, title, starts_at, description) values (auth.uid(), '''', now(), repeat(''가'', %s))', 10000, 'calendar_events_description_size'),
  ('insert into public.categories(user_id, kind, name) values (auth.uid(), ''expense'', repeat(''가'', %s))', 500, 'categories_name_size'),
  ('insert into public.daily_logs(user_id, date, one_line) values (auth.uid(), ''2026-01-01'', repeat(''가'', %s))', 500, 'daily_logs_one_line_size'),
  ('insert into public.sticky_notes(user_id, color, body) values (auth.uid(), ''pink'', repeat(''가'', %s))', 10000, 'sticky_notes_body_size'),
  ('insert into public.subscriptions(user_id, name, amount, cycle, next_billing_at) values (auth.uid(), repeat(''가'', %s), 1, ''monthly'', ''2026-01-01'')', 500, 'subscriptions_name_size'),
  -- jsonb 는 {"x": "..."} 로 적히므로 글자 앞뒤로 9바이트가 붙는다.
  ('update public.profiles set preferences = jsonb_build_object(''x'', repeat(''a'', %s)) where id = auth.uid()', 65536 - 9, 'profiles_preferences_size'),
  ('update public.profiles set display_name = repeat(''가'', %s) where id = auth.uid()', 500, 'profiles_display_name_size'),
  -- 기존 check 는 앞뒤 공백을 빼고 잰다.
  ('update public.category_rules set category = rpad(''식비'', %s)', 500, 'category_rules_category_size'),
  ('update public.savings_goals set name = rpad(''여행'', %s)', 500, 'savings_goals_name_size');
select pg_temp.check_that(pg_temp.blocked_by(format(statement, max_length)) is null, constraint_name || ' 한도까지 저장한다') from cases;
select pg_temp.check_that(pg_temp.blocked_by(format(statement, max_length + 1)) = constraint_name, constraint_name || ' 한도를 넘으면 막는다') from cases;

-- 거래 가져오기처럼 한 번에 많이 넣는 것은 막지 않는다.
insert into public.transactions(user_id, kind, amount, description) select auth.uid(), 'expense', n, '거래 ' || n from generate_series(1, 2000) n;
reset role;

-- 이미 한도를 넘는 행이 있어도 적용된다. 그 행은 줄여야 수정할 수 있고, 다른 행에는 영향이 없다.
alter table public.notes drop constraint notes_body_size;
insert into public.notes(user_id, title, body) values (:'a', '긴 메모', repeat('가', 600000));
\i supabase/migrations/0024_text_size_limits.sql
set local role authenticated;
select pg_temp.check_that(pg_temp.blocked_by('update public.notes set pinned = true where title = ''긴 메모''') = 'notes_body_size', '넘는 기존 행은 줄이기 전에는 수정할 수 없다');
select pg_temp.check_that(pg_temp.blocked_by('update public.notes set body = ''짧게'' where title = ''긴 메모''') is null, '기존 행을 줄이는 수정은 된다');
reset role;

rollback;
