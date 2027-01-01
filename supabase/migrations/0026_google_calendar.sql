-- 구글 캘린더 읽기 연동. 사람마다 한 행이고, 행이 있으면 연결된 것이다.
-- 갱신 토큰은 앱 서버가 암호화해 넣는다(src/lib/google-calendar/seal.ts). 일정은 저장하지 않는다.
create table public.google_calendar_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null check (length(refresh_token) between 1 and 5000),
  -- 구글이 토큰을 거절했다. 사용자가 다시 연결해야 한다.
  broken boolean not null default false,
  connected_at timestamptz not null default now()
);
-- 정책을 만들지 않는다. service_role 만 읽고 쓴다.
alter table public.google_calendar_connections enable row level security;
revoke all on public.google_calendar_connections from public, anon, authenticated;
