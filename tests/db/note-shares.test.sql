-- 0025: 공유를 켠 메모만 주소로 읽히고, 남의 메모는 공유할 수 없다.
begin;
create function pg_temp.check_that(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception '실패: %', message; end if;
end $$;
create temp table links(step text primary key, token text);
grant all on links to authenticated, anon;

\set a '00000000-0000-4000-8000-00000000000a'
\set b '00000000-0000-4000-8000-00000000000b'
\set note '00000000-0000-4000-8000-0000000000a1'
\set secret '00000000-0000-4000-8000-0000000000a2'
insert into auth.users(id, email) values (:'a', 'a@example.invalid'), (:'b', 'b@example.invalid');
insert into public.notes(id, user_id, title, body, tags, folder) values
  (:'note', :'a', '공유할 메모', '<p>본문</p>', '{비밀태그}', 'work'), (:'secret', :'a', '비공개', '<p>비밀</p>', '{}', null);

set local role authenticated;
set local "request.jwt.claim.sub" = :'a';
insert into public.note_shares(note_id) values (:'note');
insert into links select 'first', token from public.note_shares where note_id = :'note';
select pg_temp.check_that(token ~ '^[0-9a-f]{32}$', '주소는 32자 16진수다') from links;
do $$ begin
  insert into public.note_shares(note_id, token) values ('00000000-0000-4000-8000-0000000000a2', 'easy');
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update public.note_shares set token = 'easy';
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;

-- 다른 사용자는 공유를 보거나 끄지 못하고, 남의 메모를 공유하지 못한다.
set local "request.jwt.claim.sub" = :'b';
select pg_temp.check_that(not exists(select 1 from public.note_shares), '남의 공유는 보이지 않는다');
delete from public.note_shares;
do $$ begin
  insert into public.note_shares(note_id) values ('00000000-0000-4000-8000-0000000000a2');
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
reset role;

-- 로그인하지 않은 사람.
set local role anon;
set local "request.jwt.claim.sub" = '';
select pg_temp.check_that(
  (select to_jsonb(n) - 'updated_at' from public.get_shared_note((select token from links where step = 'first')) n)
    = '{"title": "공유할 메모", "body": "<p>본문</p>"}', '제목과 본문만 읽힌다');
select pg_temp.check_that((select count(*) from public.get_shared_note('wrong')) = 0, '틀린 주소는 비어 있다');
select pg_temp.check_that((select count(*) from public.get_shared_note(null)) = 0, '빈 주소는 비어 있다');
select pg_temp.check_that((select count(*) from public.notes) = 0, '메모 표는 읽히지 않는다');
do $$ begin
  perform 1 from public.note_shares;
  raise exception 'must fail';
exception when insufficient_privilege then null; end $$;
reset role;

-- 껐다 켜면 예전 주소는 닫힌 채로 새 주소가 생긴다.
set local role authenticated;
set local "request.jwt.claim.sub" = :'a';
delete from public.note_shares where note_id = :'note';
select pg_temp.check_that((select count(*) from public.get_shared_note((select token from links where step = 'first'))) = 0, '끄면 닫힌다');
insert into public.note_shares(note_id) values (:'note');
insert into links select 'second', token from public.note_shares where note_id = :'note';
select pg_temp.check_that((select count(*) from public.get_shared_note((select token from links where step = 'first'))) = 0, '예전 주소는 계속 닫혀 있다');
select pg_temp.check_that((select count(*) from public.get_shared_note((select token from links where step = 'second'))) = 1, '새 주소가 열린다');
delete from public.notes where id = :'note';
select pg_temp.check_that(not exists(select 1 from public.note_shares), '메모를 지우면 공유도 지워진다');
rollback;
