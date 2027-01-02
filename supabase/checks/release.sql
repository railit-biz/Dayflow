-- 읽기 전용 배포 점검. 가입 트리거(bootstrap/0000)와 0006, 0012~0027의 구조를 카탈로그에서 대조한다.
-- 사용자 레코드를 조회하지 않는다. 정책 식과 역할은 결과에서 별도로 확인한다.
with expected(table_name) as (
  values ('profiles'), ('sticky_notes'), ('notes'), ('checklist_items'),
    ('daily_logs'), ('pinned_info'), ('accounts'), ('categories'),
    ('transactions'), ('subscriptions'), ('calendar_events'), ('webhook_events'),
    ('ledger_rules'), ('category_rules'), ('savings_goals'), ('note_shares'), ('google_calendar_connections'),
    ('billing_subscriptions'), ('billing_payments'), ('billing_refunds')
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
    when table_name in ('webhook_events','billing_subscriptions','billing_payments','billing_refunds','google_calendar_connections')
      and policy_count <> 0 then 'unexpected policy'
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
    -- 0025: 로그인하지 않은 사람은 함수로만 읽고, 주소는 DB 만 정한다.
    when table_name = 'note_shares' and not (
      policy_count = 1 and commands = array['ALL']
      and not has_any_column_privilege('anon', i.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
      and not has_table_privilege('anon', i.oid, 'DELETE,TRUNCATE,TRIGGER')
      and not has_column_privilege('authenticated', i.oid, 'token', 'INSERT')
      and not has_any_column_privilege('authenticated', i.oid, 'UPDATE')
      and exists (
        select 1 from pg_catalog.pg_proc f
        where f.oid = to_regprocedure('public.get_shared_note(text)')
          and f.prosecdef and has_function_privilege('anon', f.oid, 'EXECUTE')
      )
    ) then 'check note share access'
    -- 0027: 사용자가 자기 행을 지우고 다시 만들어 플랜 시각을 비우지 못하게 한다.
    when table_name = 'profiles' and (
      policy_count <> 3 or commands <> array['INSERT','SELECT','UPDATE']
      or has_table_privilege('authenticated', i.oid, 'DELETE') or has_table_privilege('anon', i.oid, 'DELETE')
    ) then 'check profile delete'
    when table_name not in ('profiles','webhook_events','ledger_rules','category_rules','savings_goals','note_shares','google_calendar_connections',
      'billing_subscriptions','billing_payments','billing_refunds') and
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
    -- 0016과 0021은 이름과 권한이 같아 본문으로 구분한다. 0021은 무료 한도를 넘는 규칙을 건너뛰지 않고 멈춰 둔다.
    when table_name = 'ledger_rules' and not exists (
      select 1 from pg_catalog.pg_proc f
      where f.oid = to_regprocedure('public.post_due_ledger_rules()')
        and regexp_replace(f.prosrc, '\s', '', 'g') like '%continuewhennotproandposition\_no>3;%'
    ) then 'check ledger posting version'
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
    -- 0026: 갱신 토큰이 들어 있어 서버만 읽고 쓴다.
    when table_name = 'google_calendar_connections' and (
      exists (
        select 1 from unnest(array['anon', 'authenticated']) as r(role_name)
        where has_any_column_privilege(r.role_name, i.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
          or has_table_privilege(r.role_name, i.oid, 'DELETE,TRUNCATE,TRIGGER')
      ) or not (
        has_table_privilege('service_role', i.oid, 'SELECT') and has_table_privilege('service_role', i.oid, 'INSERT')
        and has_table_privilege('service_role', i.oid, 'UPDATE') and has_table_privilege('service_role', i.oid, 'DELETE')
      )
    ) then 'check google calendar grants'
    -- 결제 테이블은 service_role만 읽고 쓴다. 빌링키가 들어 있어 컬럼 단위 권한도 없어야 한다.
    when table_name in ('billing_subscriptions','billing_payments','billing_refunds') and exists (
      select 1 from unnest(array['anon', 'authenticated']) as r(role_name)
      where has_any_column_privilege(r.role_name, i.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
        or has_table_privilege(r.role_name, i.oid, 'DELETE,TRUNCATE,TRIGGER')
    ) then 'check billing grants'
    when table_name in ('billing_subscriptions','billing_payments','billing_refunds') and not (
      has_table_privilege('service_role', i.oid, 'SELECT')
      and has_table_privilege('service_role', i.oid, 'INSERT')
      and has_table_privilege('service_role', i.oid, 'UPDATE')
    ) then 'check billing grants'
    -- 기대 컬럼: 이름, 타입, not null 여부. 0020·0022·0023이 추가한 것만 본다.
    when exists (
      select 1 from (values
        ('billing_payments', 'refunded_amount', 'integer', true),
        ('billing_payments', 'refunded_at', 'timestamp with time zone', false),
        ('billing_payments', 'refund_applied_at', 'timestamp with time zone', false),
        ('billing_payments', 'receipt_url', 'text', false),
        ('billing_subscriptions', 'plan_off_at', 'timestamp with time zone', false),
        ('billing_subscriptions', 'cancel_requested_at', 'timestamp with time zone', false)
      ) as w(table_name, column_name, type_name, is_not_null)
      where w.table_name = i.table_name and not exists (
        select 1 from pg_catalog.pg_attribute a
        where a.attrelid = i.oid and a.attname = w.column_name
          and a.attnum > 0 and not a.attisdropped
          and format_type(a.atttypid, a.atttypmod) = w.type_name
          and a.attnotnull = w.is_not_null
      )
    ) then 'check billing columns'
    -- 제약은 이름과 종류를 보고, 외래 키는 탈퇴할 때의 동작(c=cascade, n=set null, a=no action)까지 본다.
    when exists (
      select 1 from (values
        ('billing_subscriptions', 'billing_subscriptions_pkey', 'p', ' '),
        ('billing_subscriptions', 'billing_subscriptions_user_id_fkey', 'f', 'c'),
        ('billing_subscriptions', 'billing_subscriptions_key_when_renewing', 'c', ' '),
        ('billing_subscriptions', 'billing_subscriptions_cancel_request_when_pending', 'c', ' '),
        ('billing_payments', 'billing_payments_pkey', 'p', ' '),
        ('billing_payments', 'billing_payments_user_id_fkey', 'f', 'n'),
        ('billing_payments', 'billing_payments_refunded_range', 'c', ' '),
        ('billing_payments', 'billing_payments_refunded_at_set', 'c', ' '),
        ('billing_payments', 'billing_payments_receipt_https', 'c', ' '),
        ('billing_refunds', 'billing_refunds_pkey', 'p', ' '),
        ('billing_refunds', 'billing_refunds_order_id_fkey', 'f', 'a')
      ) as w(table_name, constraint_name, kind, on_delete)
      where w.table_name = i.table_name and not exists (
        select 1 from pg_catalog.pg_constraint k
        where k.conrelid = i.oid and k.conname = w.constraint_name
          and k.contype::text = w.kind and k.convalidated
          and (w.kind <> 'f' or k.confdeltype::text = w.on_delete)
      )
    ) then 'check billing constraints'
    -- 0024의 크기 제한. 제약 이름은 <표>_<열>_size 이고 정의에 적힌 상한까지 본다.
    -- not valid 로 추가하므로 convalidated 는 보지 않는다. 새로 쓰는 값은 not valid 여도 막힌다.
    when exists (
      select 1 from (values
        ('profiles', 'display_name', 500), ('profiles', 'avatar_url', 5000), ('profiles', 'timezone', 500),
        ('profiles', 'preferences', 65536),
        ('sticky_notes', 'title', 500), ('sticky_notes', 'body', 10000), ('sticky_notes', 'emoji', 500),
        ('notes', 'title', 500), ('notes', 'body', 500000), ('notes', 'folder', 500), ('notes', 'tags', 10000),
        ('checklist_items', 'content', 5000),
        ('daily_logs', 'one_line', 500),
        ('pinned_info', 'label', 500), ('pinned_info', 'value', 5000), ('pinned_info', 'category', 500),
        ('accounts', 'name', 500), ('accounts', 'currency', 500),
        ('categories', 'name', 500), ('categories', 'icon', 500), ('categories', 'color', 500),
        ('transactions', 'description', 500), ('transactions', 'counterparty', 500), ('transactions', 'memo', 10000),
        ('subscriptions', 'name', 500),
        ('calendar_events', 'title', 500), ('calendar_events', 'place', 500), ('calendar_events', 'description', 10000),
        ('calendar_events', 'cat', 500), ('calendar_events', 'color', 500), ('calendar_events', 'recurrence_rule', 500),
        ('ledger_rules', 'label', 500), ('ledger_rules', 'category', 500),
        ('category_rules', 'category', 500),
        ('savings_goals', 'name', 500)
      ) as w(table_name, column_name, max_size)
      where w.table_name = i.table_name and not exists (
        select 1 from pg_catalog.pg_constraint k
        where k.conrelid = i.oid and k.contype = 'c'
          and k.conname = w.table_name || '_' || w.column_name || '_size'
          and pg_get_constraintdef(k.oid) ~ ('<= ' || w.max_size || '\M')
      )
    ) then 'check text size limits'
    when table_name in ('billing_subscriptions','billing_payments') and not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = i.oid and t.tgenabled in ('O', 'A') and t.tgtype = 19
        and t.tgfoid = to_regprocedure('public.set_updated_at()')
    ) then 'check billing updated_at trigger'
    when table_name = 'billing_refunds' and not exists (
      select 1 from pg_catalog.pg_proc f
      where f.oid = to_regprocedure('public.billing_record_refunds(text,jsonb)')
        and not f.prosecdef
        and has_function_privilege('service_role', f.oid, 'EXECUTE')
        and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
        and not has_function_privilege('anon', f.oid, 'EXECUTE')
    ) then 'check refund function'
    else 'expected structure'
  end as structural_check, details
from inventory i
order by table_name;
