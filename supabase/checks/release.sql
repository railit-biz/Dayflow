-- 읽기 전용 배포 점검. 가입 트리거(bootstrap/0000)와 0006, 0012~0018의 구조를 카탈로그에서 대조한다.
-- 사용자 레코드를 조회하지 않는다. 정책 식과 역할은 결과에서 별도로 확인한다.
with expected(table_name) as (
  values ('profiles'), ('sticky_notes'), ('notes'), ('checklist_items'),
    ('daily_logs'), ('pinned_info'), ('accounts'), ('categories'),
    ('transactions'), ('subscriptions'), ('calendar_events'), ('webhook_events'),
    ('ledger_rules'), ('category_rules'), ('savings_goals')
), inventory as (
  select e.table_name, c.oid, c.relrowsecurity,
    coalesce(p.commands, '{}'::text[]) as commands,
    coalesce(p.policy_count, 0) as policy_count,
    p.details
  from expected e
  left join pg_catalog.pg_class c
    on c.relnamespace = 'public'::regnamespace and c.relname = e.table_name
    and c.relkind in ('r', 'p')
  left join lateral (
    select array_agg(distinct cmd::text order by cmd::text) as commands,
      count(*) as policy_count,
      jsonb_agg(jsonb_build_object(
        'operation', cmd, 'roles', roles, 'using', qual, 'check', with_check
      ) order by cmd, policyname) as details
    from pg_catalog.pg_policies
    where schemaname = 'public' and tablename = e.table_name
  ) p on true
)
select table_name,
  case
    when oid is null then 'missing table'
    when not relrowsecurity then 'RLS disabled'
    when table_name = 'webhook_events' and policy_count <> 0 then 'unexpected policy'
    when table_name = 'webhook_events' and not exists (
      select 1 from pg_catalog.pg_constraint k
      where k.conrelid = i.oid and k.contype = 'p'
        and pg_get_constraintdef(k.oid) = 'PRIMARY KEY (provider, event_id)'
    ) then 'check webhook primary key'
    when table_name in ('ledger_rules','category_rules','savings_goals') and
      (policy_count <> 1 or commands <> array['ALL'])
      then 'check rule policy'
    when table_name in ('ledger_rules','category_rules','savings_goals') and not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = i.oid and t.tgenabled in ('O','A') and t.tgtype = 5
        and t.tgfoid = case when i.table_name = 'ledger_rules'
          then to_regprocedure('public.check_ledger_quota()')
          when i.table_name = 'category_rules' then to_regprocedure('public.check_category_rule_limit()')
          else to_regprocedure('public.check_savings_limit()') end
    ) then 'check rule limit trigger'
    when table_name not in ('webhook_events','ledger_rules','category_rules','savings_goals') and
      (policy_count <> 4 or commands <> array['DELETE','INSERT','SELECT','UPDATE'])
      then 'check policy coverage'
    when table_name = 'profiles' and not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = i.oid and t.tgname = 'profiles_protect_plan'
        and t.tgenabled in ('O', 'A')
        and t.tgfoid = to_regprocedure('public.protect_profile_plan()')
    ) then 'check plan trigger'
    -- 가입 트리거 이름은 운영과 다를 수 있어 부르는 함수로 찾는다.
    -- 둘 이상이면 가입마다 profiles insert 가 두 번 돌아 가입이 실패하므로 정확히 하나여야 한다.
    when table_name = 'profiles' and (
      select count(*) <> 1
        or count(*) filter (where t.tgenabled in ('O', 'A') and t.tgtype = 5) <> 1
      from pg_catalog.pg_trigger t
      where t.tgrelid = to_regclass('auth.users') and not t.tgisinternal
        and t.tgfoid = to_regprocedure('public.handle_new_user()')
    ) then 'check signup trigger'
    when table_name = 'sticky_notes' and not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = i.oid and t.tgname = 'sticky_notes_check_plan_limit'
        and t.tgenabled in ('O', 'A') and t.tgtype = 5
        and t.tgfoid = to_regprocedure('public.check_sticky_plan_limit()')
    ) then 'check sticky limit trigger'
    when table_name = 'transactions' and not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = i.oid and a.attname = 'counterparty'
        and a.attnum > 0 and not a.attisdropped
        and a.atttypid = 'pg_catalog.text'::regtype
        and not a.attnotnull and not a.atthasdef
    ) then 'check counterparty column'
    when table_name = 'ledger_rules' and not exists (
      select 1 from pg_catalog.pg_proc f
      where f.oid = to_regprocedure('public.post_due_ledger_rules()')
        and not f.prosecdef
        and has_function_privilege('authenticated', f.oid, 'EXECUTE')
        and not has_function_privilege('anon', f.oid, 'EXECUTE')
    ) then 'check ledger posting function'
    when table_name = 'ledger_rules' and not (
      has_table_privilege('authenticated', i.oid, 'SELECT')
      and has_table_privilege('authenticated', i.oid, 'DELETE')
      and not has_table_privilege('authenticated', i.oid, 'INSERT,UPDATE,TRUNCATE,REFERENCES,TRIGGER')
      and array(
        select a.attname::text from pg_catalog.pg_attribute a
        where a.attrelid = i.oid and a.attnum > 0 and not a.attisdropped
          and has_column_privilege('authenticated', i.oid, a.attnum, 'INSERT')
        order by a.attname
      ) = array['amount', 'billing_day', 'category', 'kind', 'label', 'next_month']
      and array(
        select a.attname::text from pg_catalog.pg_attribute a
        where a.attrelid = i.oid and a.attnum > 0 and not a.attisdropped
          and has_column_privilege('authenticated', i.oid, a.attnum, 'UPDATE')
        order by a.attname
      ) = array['amount', 'next_month']
      and not has_any_column_privilege('anon', i.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
      and not has_table_privilege('anon', i.oid, 'DELETE,TRUNCATE,TRIGGER')
    ) then 'check ledger grants'
    else 'expected structure'
  end as structural_check, details
from inventory i
order by table_name;
