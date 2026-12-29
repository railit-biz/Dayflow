-- 사용자가 직접 쓰는 표의 글자 열과 profiles.preferences 에 크기 상한을 둔다.
-- 공개된 anon 키로 PostgREST 를 바로 부르면 화면의 제한을 거치지 않아, 한 행에 수십 MB 를 넣어 DB 용량을 채울 수 있었다.
--
-- 값을 정한 근거 (length 는 글자 수라 한글도 한 글자로 센다)
--   한 줄 입력(제목·이름·장소 등) 500자: 화면의 입력 제한은 30~120자다. 제한이 없는 칸과 은행 내역의 긴 적요까지 넉넉히 받는다.
--   할 일·상단 고정 정보 5,000자, 거래 메모·일정 메모·스티커 10,000자: 화면에 제한이 없는 칸에 긴 글을 붙여넣는 경우를 받는다.
--   메모 본문 500,000자: 장편 소설 한 권(20만~30만 자)에 서식 태그를 더해도 들어간다.
--     이미지는 주소만 저장한다. 파일형 이미지(data:)는 편집기가 붙여넣기와 불러오기에서 버리므로 본문이 이미지로 커지지 않는다.
--   설정 65,536바이트: 실제 설정은 1KB 안팎이고, 스티커 크기는 스티커를 지울 때 함께 지운다.
-- 행 수 상한은 두지 않는다. 거래 가져오기 같은 대량 추가를 막을 수 있다.
--
-- not valid: 이미 있는 행은 검사하지 않으므로 적용이 실패하지 않는다. 다만 한도를 넘는 기존 행은 다음에 수정할 때 걸린다.
-- 열을 바꾸지 않는 수정도 행 전체를 검사한다. profiles 의 행이 한도를 넘으면 결제 뒤 plan 갱신도 실패하니,
-- 적용하기 전에 아래 읽기 전용 쿼리로 넘는 행이 없는지 확인한다. 결과의 모든 over_limit 가 0 이면 된다.
/*
select 'profiles' as table_name, count(*) as over_limit from public.profiles
  where length(display_name) > 500 or length(avatar_url) > 5000 or length(timezone) > 500 or octet_length(preferences::text) > 65536
union all select 'sticky_notes', count(*) from public.sticky_notes
  where length(title) > 500 or length(body) > 10000 or length(emoji) > 500
union all select 'notes', count(*) from public.notes
  where length(title) > 500 or length(body) > 500000 or length(folder) > 500
    or cardinality(tags) > 200 or length(array_to_string(tags, '')) > 10000
union all select 'checklist_items', count(*) from public.checklist_items where length(content) > 5000
union all select 'daily_logs', count(*) from public.daily_logs where length(one_line) > 500
union all select 'pinned_info', count(*) from public.pinned_info
  where length(label) > 500 or length(value) > 5000 or length(category) > 500
union all select 'accounts', count(*) from public.accounts where length(name) > 500 or length(currency) > 500
union all select 'categories', count(*) from public.categories
  where length(name) > 500 or length(icon) > 500 or length(color) > 500
union all select 'transactions', count(*) from public.transactions
  where length(description) > 500 or length(counterparty) > 500 or length(memo) > 10000
union all select 'subscriptions', count(*) from public.subscriptions where length(name) > 500
union all select 'calendar_events', count(*) from public.calendar_events
  where length(title) > 500 or length(place) > 500 or length(description) > 10000
    or length(cat) > 500 or length(color) > 500 or length(recurrence_rule) > 500
union all select 'ledger_rules', count(*) from public.ledger_rules where length(label) > 500 or length(category) > 500
union all select 'category_rules', count(*) from public.category_rules where length(category) > 500
union all select 'savings_goals', count(*) from public.savings_goals where length(name) > 500;
*/
--
-- 제약 이름은 "<표>_<열>_size" 로 맞춘다. 앱(src/data/source/save-error.ts)이 이 이름으로 어느 칸이 긴지 알려 준다.
-- 규칙 표(0016~0018)의 기존 check 는 앞뒤 공백을 뺀 길이만 재므로, 공백만 길게 넣는 경우를 여기서 막는다.
do $$
declare
  item record;
begin
  for item in
    select * from (values
      ('profiles', 'display_name', 500), ('profiles', 'avatar_url', 5000), ('profiles', 'timezone', 500),
      ('sticky_notes', 'title', 500), ('sticky_notes', 'body', 10000), ('sticky_notes', 'emoji', 500),
      ('notes', 'title', 500), ('notes', 'body', 500000), ('notes', 'folder', 500),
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
    ) as limits(tbl, col, max_length)
  loop
    execute format('alter table public.%I drop constraint if exists %I', item.tbl, item.tbl || '_' || item.col || '_size');
    execute format('alter table public.%I add constraint %I check (length(%I) <= %s) not valid',
      item.tbl, item.tbl || '_' || item.col || '_size', item.col, item.max_length);
  end loop;
end $$;

alter table public.notes drop constraint if exists notes_tags_size;
alter table public.notes add constraint notes_tags_size
  check (cardinality(tags) <= 200 and length(array_to_string(tags, '')) <= 10000) not valid;

alter table public.profiles drop constraint if exists profiles_preferences_size;
alter table public.profiles add constraint profiles_preferences_size
  check (octet_length(preferences::text) <= 65536) not valid;
