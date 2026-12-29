-- ============================================================
-- 0000_base.sql — 0003 이전에 저장소 밖에서 만든 기본 객체 (재구성)
-- ============================================================
--
-- 가입자가 없는 새 Supabase 프로젝트 전용이다. 운영 프로젝트에서는 실행하지 않는다.
-- 이 파일을 먼저 실행하고, supabase/migrations 의 모든 파일을 파일명 순서대로 실행한다.
-- 절차는 supabase/bootstrap/README.md 를 따른다.
--
-- 재구성이다. 운영 DB 의 원본 DDL(0001·0002 로 추정)은 저장소에 없다.
-- 근거:
--   - profiles 컬럼: src/data/source/db.types.ts 의 profiles Row/Insert 에서
--     0009(preferences)·0011(plan, plan_updated_at) 이 추가한 컬럼을 뺐다.
--     Insert 에서 timezone·theme·created_at·updated_at 이 선택 항목이라 기본값이 있다.
--   - 기본값·FK·theme check: 2026-05-06 판 docs/supabase-plan.md(1c1a31b) §4.1 의 제안 DDL.
--     nullability 는 db.types.ts 를 따랐다(제안 DDL 은 nullable 이었다).
--   - handle_new_user v1: 0004 의 profiles insert 와 같은 식(제안 DDL §6.1 과도 같다).
--   - 정책 이름: 0006 이 "기존과 동일한 이름"으로 drop + recreate 한 profiles_*_own 4개.
--   - 트리거 이름 on_auth_user_created: Supabase 관례이자 제안 DDL §6.1 의 이름.
--     운영 트리거 이름은 확인 불가.
--   - trg_profiles_updated: 제안 DDL §6.2. set_updated_at 이 0003 보다 먼저 있었던 이유가
--     profiles 트리거라고 보고 넣었다. 운영에 있는지는 확인 불가.
-- 운영과 대조하려면 supabase/bootstrap/verify-base.sql 을 운영 프로젝트에서 실행한다.
--
-- 가입자가 생기기 전까지는 다시 실행해도 결과가 같다.
-- 가입자가 있으면 모든 단계가 각자 auth.users 를 확인하고 오류를 내며, 아무것도 바꾸지 않는다.
-- 마이그레이션을 적용한 뒤 다시 실행해도 set_updated_at·handle_new_user(0004 판)와
-- profiles 정책(0006 판)을 예전 판으로 되돌리지 않는다.
-- 테이블·함수 권한은 Supabase 기본 권한(public 스키마 default privileges)을 따른다.
-- 0003 이후의 도메인 테이블과 같은 방식이다.

-- ─── 0. 새 프로젝트인지 확인 ───────────────────────────────────
-- 운영처럼 가입자가 있는 프로젝트에서 실행하면 가입 트리거가 둘이 되어
-- 가입이 실패할 수 있다(이름이 다른 기존 트리거 + on_auth_user_created). 행 수만 본다.
-- SQL Editor 와 README 의 psql 루프(ON_ERROR_STOP=1)는 여기서 멈춘다. 하지만 ON_ERROR_STOP 없이
-- `psql -f` 로 실행하면 오류 뒤에도 다음 문을 실행한다. 그래서 1~3단계도 블록마다 같은 확인을 한다.
do $$
begin
  if exists (select 1 from auth.users) then
    raise exception '0000_base.sql 은 가입자가 없는 새 프로젝트 전용이다. auth.users 에 행이 있어 중단한다.';
  end if;
end
$$;

-- ─── 1. updated_at 갱신 함수 (0003 의 트리거 3개가 참조) ──────────
-- search_path 고정: 2026-05-07 advisor 기록(6cba5eb)에 function_search_path_mutable
-- 경고가 없었으므로 운영 함수도 search_path 를 고정했다고 본다. 값은 확인 불가.
-- 함수가 이미 있으면 만들지 않는다(이미 쓰고 있는 함수를 재구성 판으로 덮어쓰지 않기 위해).
do $do$
begin
  if exists (select 1 from auth.users) then
    raise exception '0000_base.sql 은 가입자가 없는 새 프로젝트 전용이다. auth.users 에 행이 있어 중단한다.';
  end if;

  if pg_catalog.to_regprocedure('public.set_updated_at()') is null then
    create function public.set_updated_at()
    returns trigger
    language plpgsql
    set search_path = public
    as $fn$
    begin
      new.updated_at = now();
      return new;
    end;
    $fn$;
  end if;
end
$do$;

-- ─── 2. profiles ──────────────────────────────────────────────
-- preferences(0009), plan·plan_updated_at·profiles_plan_check(0011) 은 각 마이그레이션이 추가한다.
do $$
begin
  if exists (select 1 from auth.users) then
    raise exception '0000_base.sql 은 가입자가 없는 새 프로젝트 전용이다. auth.users 에 행이 있어 중단한다.';
  end if;

  create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    avatar_url text,
    timezone text not null default 'Asia/Seoul',
    theme text not null default 'light' check (theme in ('light', 'dark')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );

  alter table public.profiles enable row level security;

  -- 0006 이전 형태(auth.uid() 직접 호출). 0006 이 같은 이름으로 (select auth.uid()) 형태로 다시 만든다.
  -- 이미 있으면 건드리지 않는다(0006 판을 되돌리지 않기 위해).
  if not exists (select 1 from pg_catalog.pg_policies
                 where schemaname = 'public' and tablename = 'profiles'
                   and policyname = 'profiles_select_own') then
    create policy profiles_select_own on public.profiles
      for select using (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_catalog.pg_policies
                 where schemaname = 'public' and tablename = 'profiles'
                   and policyname = 'profiles_insert_own') then
    create policy profiles_insert_own on public.profiles
      for insert with check (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_catalog.pg_policies
                 where schemaname = 'public' and tablename = 'profiles'
                   and policyname = 'profiles_update_own') then
    create policy profiles_update_own on public.profiles
      for update using (auth.uid() = id) with check (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_catalog.pg_policies
                 where schemaname = 'public' and tablename = 'profiles'
                   and policyname = 'profiles_delete_own') then
    create policy profiles_delete_own on public.profiles
      for delete using (auth.uid() = id);
  end if;

  drop trigger if exists trg_profiles_updated on public.profiles;
  create trigger trg_profiles_updated before update on public.profiles
    for each row execute function public.set_updated_at();
end
$$;

-- ─── 3. 가입 시 profiles 생성 ─────────────────────────────────
-- v1: profiles 만 insert 한다. 0004 가 create or replace 로 v2(카테고리 21개 시드 추가)로 바꾼다.
-- 함수가 이미 있으면 만들지 않는다(0004 판을 v1 로 되돌리지 않기 위해).
-- security definer + search_path 고정은 0004 v2 와 같다.
do $do$
begin
  if exists (select 1 from auth.users) then
    raise exception '0000_base.sql 은 가입자가 없는 새 프로젝트 전용이다. auth.users 에 행이 있어 중단한다.';
  end if;

  if pg_catalog.to_regprocedure('public.handle_new_user()') is null then
    create function public.handle_new_user()
    returns trigger
    language plpgsql
    security definer
    set search_path = public
    as $fn$
    begin
      insert into public.profiles (id, display_name)
      values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
      return new;
    end;
    $fn$;
  end if;
end
$do$;

-- auth.users 는 Supabase Auth 소유 테이블이라 SQL Editor 의 postgres 역할이 소유자가 아니다.
-- drop trigger 는 테이블 소유권이 필요해 막힐 수 있으므로, drop + create 대신 없을 때만 만든다.
-- auth.users 에 트리거를 만드는 것은 Supabase 문서의 가입 트리거 예제와 같은 경로다.
-- 있는지는 이름이 아니라 부르는 함수로 본다. handle_new_user() 를 부르는 트리거가 이름과 상관없이
-- 하나라도 있으면 만들지 않는다. 둘이 되면 가입마다 profiles insert 가 두 번 돌고, 두 번째가
-- PK 에 걸려 auth.users insert 까지 롤백된다(모든 가입이 "Database error saving new user").
do $$
begin
  if exists (select 1 from auth.users) then
    raise exception '0000_base.sql 은 가입자가 없는 새 프로젝트 전용이다. auth.users 에 행이 있어 중단한다.';
  end if;

  if not exists (select 1 from pg_catalog.pg_trigger
                 where tgrelid = 'auth.users'::regclass and not tgisinternal
                   and tgfoid = 'public.handle_new_user()'::regprocedure) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end
$$;
