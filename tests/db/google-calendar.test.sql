-- 0026: 갱신 토큰은 서버만 읽고 쓰고, 탈퇴하면 지워진다.
begin;
insert into auth.users(id, email) values ('00000000-0000-4000-8000-00000000000a', 'a@example.invalid');
set local role service_role;
insert into public.google_calendar_connections(user_id, refresh_token) values ('00000000-0000-4000-8000-00000000000a', 'sealed');
update public.google_calendar_connections set broken = true;
reset role;

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000000a';
do $$ begin
  perform 1 from public.google_calendar_connections;
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
do $$ begin
  delete from public.google_calendar_connections;
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
reset role;
set local role anon;
do $$ begin
  perform 1 from public.google_calendar_connections;
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
reset role;

delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
do $$ begin
  assert not exists (select 1 from public.google_calendar_connections), 'cascade';
end $$;
rollback;
