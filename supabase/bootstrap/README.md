# 새 Supabase 프로젝트 스키마 만들기 (bootstrap)

빈 Supabase 프로젝트에 운영과 같은 DB 스키마를 만드는 절차다. 지금의 개발 프로젝트를 이 절차로 만들었다. `supabase/migrations` 는 `0003` 부터 시작하고, 그 이전 객체(`profiles` 테이블, `set_updated_at()`, 첫 `handle_new_user()` 와 가입 트리거)는 저장소 밖에서 만들어졌다. `0000_base.sql` 이 이 객체들을 재구성한다.

```mermaid
flowchart LR
  A["verify-base.sql<br/>운영에서 대조"] --> B["0000_base.sql"]
  B --> C["migrations 전부<br/>파일명 순서대로"]
  C --> D["release.sql 점검"]
  D --> E["delete-account 배포"]
  E --> F["앱 연결 · 가입 확인"]
```

Auth(이메일·Google·리다이렉트 URL)와 Vercel 설정은 [운영 · 개발 환경](../../docs/dev-environment.md)을 따른다.

## 1. 언제 쓰나

- 가입자가 없는 **새 프로젝트에서만** 쓴다.
- **운영 프로젝트에는 실행하지 않는다.** 운영에는 이 객체가 이미 있다. `0000_base.sql` 은 `auth.users` 에 행이 있으면 단계마다 오류를 내고 아무것도 바꾸지 않는다(`ON_ERROR_STOP` 없는 `psql -f` 처럼 오류 뒤에도 다음 문을 실행하는 클라이언트여도 같다). 그래도 실행 전에 대시보드의 프로젝트 이름과 ref 를 먼저 확인한다.
- 앱(dev 서버)을 이 프로젝트에 연결하기 전에 끝낸다. 먼저 가입한 계정이 있으면 `0000_base.sql` 이 멈추고, 그 계정에는 `profiles` 행과 기본 카테고리가 생기지 않는다. 이때는 대시보드에서 그 계정을 지운 뒤 다시 시작한다.

## 2. 파일

| 파일 | 내용 | 실행 대상 |
| --- | --- | --- |
| `0000_base.sql` | 0003 이전 기본 객체 재구성. 여러 번 실행해도 결과가 같다(가입자가 생기기 전까지) | 새 프로젝트 |
| `verify-base.sql` | `0000_base.sql` 이 재구성한 객체의 실제 정의를 출력하는 읽기 전용 카탈로그 조회 | 운영 프로젝트 |

## 3. `0000_base.sql` 이 만드는 것

| 객체 | 내용 | 근거 |
| --- | --- | --- |
| `public.set_updated_at()` | `new.updated_at = now()` 트리거 함수, `search_path = public` | 0003 의 트리거 3개가 참조. 정의는 재구성 |
| `public.profiles` | `id` uuid PK → `auth.users(id)` `on delete cascade` · `display_name` text · `avatar_url` text · `timezone` text not null default `'Asia/Seoul'` · `theme` text not null default `'light'` check (`light`, `dark`) · `created_at`·`updated_at` timestamptz not null default `now()` | 컬럼·null 허용은 `src/data/source/db.types.ts`. 기본값·FK·check 는 2026-05-06 판 설계 문서(커밋 1c1a31b 의 `docs/supabase-plan.md`)의 제안 DDL |
| profiles RLS | `enable row level security` | 저장소에 없던 문 |
| `profiles_select_own` · `_insert_own` · `_update_own` · `_delete_own` | `auth.uid() = id`. 0006 이 같은 이름으로 `(select auth.uid()) = id` 형태로 다시 만든다 | 0006 주석 "정책 이름은 기존과 동일하게 유지" |
| `trg_profiles_updated` | `profiles` before update → `set_updated_at()` | 제안 DDL. 운영에 있는지 확인 불가 |
| `public.handle_new_user()` v1 | `security definer`, `search_path = public`. `profiles(id, display_name)` insert. 0004 가 v2(카테고리 21개 시드)로 바꾼다 | 0004 와 같은 insert 식 |
| `on_auth_user_created` | `auth.users` after insert 행 트리거 → `handle_new_user()`. `handle_new_user()` 를 부르는 트리거가 이름과 상관없이 이미 있으면 만들지 않는다 | Supabase 관례 이름. 운영 트리거 이름은 확인 불가 |

- `preferences`(0009), `plan`·`plan_updated_at`·`profiles_plan_check`(0011), `profiles_protect_plan` 트리거(0013)는 각 마이그레이션이 만든다.
- 테이블·함수 권한은 따로 grant 하지 않는다. 0003 이후 도메인 테이블처럼 Supabase 의 public 스키마 기본 권한을 따른다.
- 이미 있는 `set_updated_at()`·`handle_new_user()` 와 profiles 정책은 건드리지 않는다. 마이그레이션 적용 후 다시 실행해도 0004 판 함수와 0006 판 정책이 예전 판으로 돌아가지 않는다.
- 가입 트리거는 이름이 아니라 부르는 함수(`handle_new_user()`)로 있는지 본다. `handle_new_user()` 를 부르는 트리거가 둘이 되면 가입마다 `profiles` insert 가 두 번 돌고, 두 번째가 PK 에 걸려 모든 가입이 실패한다.

## 4. 적용 전: 운영과 대조 (권장)

재구성이 운영과 다르면 dev 스키마도 다르게 만들어진다. 새 프로젝트에 적용하기 전에 운영에서 `verify-base.sql` 을 실행해 대조한다.

- 운영 SQL Editor 에 `verify-base.sql` 전체를 붙여넣고 실행한다. SELECT 문 하나라 결과가 한 표(`section`·`item`·`definition`)로 나온다. 시스템 카탈로그만 읽고 사용자 데이터 행은 읽지 않는다.
- psql 로 실행할 때는 세션을 읽기 전용으로 연다.

  ```sh
  PGOPTIONS='-c default_transaction_read_only=on' \
    psql "$PROD_DB_URL" --no-psqlrc --set=ON_ERROR_STOP=1 \
    --file=supabase/bootstrap/verify-base.sql
  ```

- 대조할 항목은 다음과 같다. 0009·0011·0013 이 만든 것(`preferences`, `plan`, `plan_updated_at`, `profiles_plan_check`, `profiles_protect_plan`)은 대조에서 뺀다.

| section | `0000_base.sql` 과 맞춰 볼 것 |
| --- | --- |
| `profiles column` | 컬럼 7개의 타입·null 허용·기본값(`timezone`, `theme` 기본값은 재구성) |
| `profiles constraint` | `profiles_id_fkey` 의 `ON DELETE CASCADE` 여부, `profiles_theme_check` 유무 |
| `profiles table` · `profiles policy` | `rls=true`, 정책 4개가 `(select auth.uid()) = id` 형태(0006 이후) |
| `profiles grant` · `profiles column grant` · `default privilege` | 운영에서 profiles 권한을 따로 조정했는지. 기본 권한과 다르면 0000 에 grant/revoke 를 추가한다 |
| `profiles trigger` · `auth.users trigger` | `trg_profiles_updated` 유무, 가입 트리거 이름과 정의 |
| `function` | `set_updated_at`·`handle_new_user` 의 `SECURITY DEFINER`·`SET search_path` 와 본문. `handle_new_user` 는 0004 판이 나와야 한다 |
| `public object` · `extension` | 저장소 마이그레이션에 없는 테이블·함수나 확장이 있는지 |

- 다르면 `0000_base.sql` 을 운영에 맞게 고친 뒤 진행하고, 이 문서 3절과 10절도 함께 고친다.

## 5. 적용 순서

1. `supabase/bootstrap/0000_base.sql`
2. `supabase/migrations/` 의 **모든** `.sql` 파일을 **파일명 순서대로**. 목록을 따로 적지 않는다. 적용하는 시점에 폴더에 있는 파일 전부가 대상이다.

- 한 파일이 실패하면 거기서 멈추고 다음 파일로 넘어가지 않는다.
- 0003·0004·0005·0016·0017·0018 은 `if not exists` 없이 테이블·컬럼·정책·함수를 만들어서, 성공한 뒤 다시 실행하면 실패한다. 실패한 파일만 원인을 고쳐 다시 실행한다. 상태가 꼬이면 프로젝트를 새로 만드는 편이 빠르다.

### 5.1 SQL Editor

1. 대시보드에서 대상 프로젝트(새 프로젝트)가 열려 있는지 이름과 ref 로 확인한다.
2. 파일 하나의 전체 내용을 새 쿼리에 붙여넣고 실행한다. 성공을 확인한 뒤 다음 파일로 넘어간다.
3. 파괴적 작업 경고가 뜨면 내용을 확인하고 실행한다. `0027` 까지의 파일에서 지우는 것은 `drop ... if exists` 뒤 바로 다시 만드는 트리거·정책·제약뿐이다(0000, 0006, 0013, 0015, 0019, 0020, 0023, 0024). `0027` 은 `profiles` 의 삭제 정책을 지우고 다시 만들지 않는다.

### 5.2 psql

연결 문자열은 대시보드 Connect 화면에서 복사한다. Direct 연결이 IPv6 문제로 붙지 않으면 Session pooler 문자열을 쓴다. 비밀번호는 문자열에 넣지 않고 환경 변수로 넘긴다.

```sh
# 저장소 루트에서 실행
printf 'DB password: '; read -rs PGPASSWORD; export PGPASSWORD; echo   # bash·zsh 공통
DB_URL='postgresql://<user>@<host>:<port>/postgres'   # Connect 화면 값, 비밀번호 제외

for f in supabase/bootstrap/0000_base.sql supabase/migrations/*.sql; do
  echo "== $f"
  psql "$DB_URL" --no-psqlrc --set=ON_ERROR_STOP=1 --single-transaction --file="$f" || break
done

unset PGPASSWORD
```

- `supabase/migrations/*.sql` 은 셸이 파일명 순서로 펼친다. 파일명이 네 자리 번호로 시작하므로 그 번호 순서다.
- `--single-transaction` 이라 실패한 파일은 통째로 롤백되고, 루프는 그 파일에서 멈춘다.

## 6. 적용 후 확인

### 6.1 `supabase/checks/release.sql`

새 프로젝트에서 실행한다. 절차와 결과 해석은 [checks/README.md](../checks/README.md)를 따른다.

```sh
psql "$DB_URL" --no-psqlrc --set=ON_ERROR_STOP=1 --file=supabase/checks/release.sql
```

- 기대 결과: 행 수가 checks/README.md 에 적힌 값(테이블마다 한 행)과 같고, 모든 행의 `structural_check` 가 `expected structure` 다.
- 새 프로젝트에서 `check signup trigger` 가 나오면 `0000_base.sql` 의 마지막 단계(`on_auth_user_created`)가 적용되지 않았거나, `handle_new_user()` 를 부르는 트리거가 둘 이상이다(이때는 가입이 모두 실패한다).
- `details` 열의 정책 식이 `(select auth.uid())` 형태인지도 본다(0006).

### 6.2 가입 확인 (앱 연결 후)

테스트 계정으로 한 번 가입한 뒤 새 프로젝트 SQL Editor 에서 확인한다. 쿼리는 [수동 점검표](../../docs/supabase-e2e-checklist.md)의 가입 절에 있다.

- `profiles` 1행, `plan = 'free'`, `display_name` 은 가입 폼의 이름(없으면 이메일 `@` 앞부분).
- `categories` 21행: income 3 · expense 10 · subscription 8 (0004 의 `handle_new_user` v2).

## 7. Edge Function `delete-account` 배포

회원 탈퇴는 `delete-account` 함수를 부른다(`src/data/auth.ts`). 새 프로젝트에도 배포해야 하고, 저장소에는 배포 스크립트·CI·`supabase/config.toml` 이 없다. 자세한 동작은 [delete-account/README.md](../functions/delete-account/README.md)를 본다.

- 함수가 읽는 값은 `SUPABASE_URL`·`SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY` 세 개다. 하나라도 없으면 토큰이 있는 요청이 모두 500 `server not configured` 다.
- 새 프로젝트에서 세 값이 모두 잡히는지 목록으로 확인하고, 없으면 `supabase secrets set` 으로 넣는다. 값은 반드시 **새 프로젝트의** 키다.
- `supabase link` 는 CLI 가 연결한 프로젝트를 바꾼다(`supabase/.temp/`). 운영 배포와 헷갈리지 않도록 명령마다 `--project-ref` 로 대상을 적는다.

```sh
supabase secrets list --project-ref <new-project-ref>
supabase functions deploy delete-account --project-ref <new-project-ref>
```

- 확인: 테스트 계정으로 설정 › 데이터 › 위험 구역 › 계정 삭제를 실행한 뒤 그 계정의 `auth.users`·`profiles`·도메인 테이블 행이 모두 지워졌는지 본다. `profiles` 는 `0000_base.sql` 의 FK `on delete cascade` 로 지워진다.

## 8. 필요 없는 것과 플랫폼에 기대는 것

| 항목 | 상태 | 근거 |
| --- | --- | --- |
| 확장 | 추가로 설치할 것 없음. `gen_random_uuid()` 는 PostgreSQL 13 이상의 기본 함수이고, 그 밖에 확장을 쓰는 문이 없다 | 마이그레이션 0003 ~ 0027 |
| Storage 버킷 | 필요 없음. 앱 코드에 `storage.from` 사용이 없다 | `src/`, `app/` |
| Realtime | 필요 없음. 구독 코드가 없다 | `src/data/store.ts` 주석뿐 |
| RPC | 둘. `post_due_ledger_rules()`(0016, 0021)는 로그인 사용자가, `billing_record_refunds()`(0020)는 결제 서버(service_role)만 부른다. 모두 마이그레이션이 만든다 | `src/data/LedgerProvider.tsx`, `src/lib/billing/store.ts` |
| DB 예약 작업 | 필요 없음. 자동결제 청구는 DB 가 아니라 Vercel Cron 이 부른다 | `vercel.json`, `app/api/cron/billing/route.ts` |
| 역할·함수 | `anon`·`authenticated`·`service_role` 역할과 `auth.uid()` 는 Supabase 가 만든다. 마이그레이션이 역할 이름을 직접 쓴다 | 0013, 0016 ~ 0021 |
| 기본 권한 | public 스키마에 새로 만든 테이블·함수에 세 역할 권한을 주는 Supabase 기본 권한에 기댄다. 0016~0018 은 규칙·목표 테이블의 권한을 직접 revoke/grant 하고, 0019·0020 은 결제 테이블에서 `anon`·`authenticated` 권한을 회수한다(`service_role` 은 기본 권한 그대로). 프로젝트를 만들 때 Data API 를 켜고 public 스키마를 노출하는 기본 설정을 유지한다. 기본 권한이 없으면 API 요청이 `permission denied` 로 실패한다 | 그 밖의 파일에는 테이블 grant 문이 없다 |

## 9. 이후 마이그레이션

- 새 마이그레이션 파일은 이 프로젝트에도 파일 하나씩 같은 방법(SQL Editor 또는 5.2 의 `psql --file`)으로 적용한다.
- 이 절차는 Supabase CLI 의 마이그레이션 이력(`supabase_migrations` 스키마)을 기록하지 않는다. 이 상태에서 `supabase db push` 를 쓰면 CLI 가 0003 부터 다시 적용하려다 실패할 수 있다. `db push` 를 쓰려면 CLI 의 `migration repair` 로 적용 기록부터 맞춘다(저장소에서 검증하지 않음).

## 10. 확인 불가 (재구성 항목)

`verify-base.sql` 결과로 확인할 때까지 아래는 추정이다.

| 항목 | 0000 의 선택 | 근거 |
| --- | --- | --- |
| `profiles.id` FK·cascade | `references auth.users(id) on delete cascade` | 제안 DDL, delete-account README 의 기존 전제 |
| `timezone`·`theme` 기본값 | `'Asia/Seoul'`·`'light'` | 제안 DDL. 기본값이 있다는 것은 db.types.ts Insert 로 확인 |
| `theme` check | `theme in ('light', 'dark')` (`profiles_theme_check`) | 제안 DDL |
| 컬럼 순서 | id, display_name, avatar_url, timezone, theme, created_at, updated_at | 제안 DDL |
| profiles 권한 | Supabase 기본 권한 | 저장소에 grant 문 없음 |
| `trg_profiles_updated` | 만든다 | 제안 DDL, `set_updated_at` 이 0003 보다 먼저 있었던 점 |
| `set_updated_at` 의 `search_path` | `public` | 2026-05-07 advisor 기록에 `function_search_path_mutable` 경고가 없었다(6cba5eb). 값은 모른다 |
| `handle_new_user` v1 의 `search_path` | `public` | 0004 v2 와 같게 맞췄다. 제안 DDL 에는 없었다 |
| 가입 트리거 이름 | `on_auth_user_created` | Supabase 관례, 제안 DDL |
| 0006 이전 profiles 정책 | `profiles_*_own` 4개, `auth.uid() = id` | 0006 주석. 대상 역할(`to ...`)은 모른다. 0006 이 다시 만들므로 최종 결과에는 영향이 없다 |
