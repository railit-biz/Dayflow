-- 메모 읽기 전용 공유 링크. 행이 있으면 공유 중이고, 지우면 그 주소는 다시 열리지 않는다.
-- notes 의 본인 전용 정책은 그대로 둔다. 로그인하지 않은 사람은 아래 함수로 주소가 맞는 메모 하나만 읽는다.
create table public.note_shares (
  note_id uuid primary key references public.notes(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- 주소는 DB 만 정한다(무작위 122비트). 사용자가 짧거나 추측할 수 있는 값을 넣지 못하게 insert 권한을 주지 않는다.
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
create index note_shares_owner on public.note_shares(user_id);
alter table public.note_shares enable row level security;
revoke all on public.note_shares from public, anon, authenticated;
grant select, delete, insert(note_id) on public.note_shares to authenticated;
create policy note_shares_owner on public.note_shares for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  );

-- RLS 를 지나 읽어야 해서 definer 다. 폴더·태그·작성자는 돌려주지 않는다.
create function public.get_shared_note(p_token text)
returns table(title text, body text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.title, n.body, n.updated_at
  from public.note_shares s
  join public.notes n on n.id = s.note_id and n.user_id = s.user_id
  where s.token = p_token
$$;
revoke execute on function public.get_shared_note(text) from public;
grant execute on function public.get_shared_note(text) to anon, authenticated;
