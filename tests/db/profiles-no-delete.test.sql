-- 0027: 사용자는 자기 profiles 행을 지울 수 없고, 고치기와 탈퇴는 그대로 된다.
\set a '00000000-0000-4000-8000-00000000000a'
insert into auth.users(id, email) values (:'a', 'a@example.invalid');
insert into public.profiles(id) values (:'a') on conflict do nothing;
update public.profiles set plan_updated_at = '2026-12-26T00:00:00Z' where id = :'a';

set role authenticated;
set "request.jwt.claim.sub" = :'a';
do $$ begin
  delete from public.profiles;
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
do $$
declare changed integer;
begin
  update public.profiles set display_name = '이름';
  get diagnostics changed = row_count;
  assert changed = 1, '자기 이름은 바꿀 수 있다';
end $$;
reset role;

do $$ begin
  assert (select plan_updated_at from public.profiles) = '2026-12-26T00:00:00Z', '플랜 시각이 남는다';
  delete from auth.users;
  assert not exists (select 1 from public.profiles), '탈퇴하면 함께 지워진다';
end $$;
