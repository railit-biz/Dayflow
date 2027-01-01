# 운영 · 개발 환경

Dayflow 는 운영과 개발 두 환경으로 돌아간다. 같은 저장소에 Vercel 프로젝트 두 개와 Supabase 프로젝트 두 개를 연결했다. 앞부분은 지금 구성의 설명이고, 2절은 처음부터 다시 만들 때 따라 하는 절차다.

## 1. 환경 한눈에

```mermaid
flowchart LR
  G["GitHub<br/>railit-biz/Dayflow"]
  G -- "main" --> P["Vercel dayflow<br/>www.dayflow.cloud"]
  G -- "develop" --> D["Vercel dayflow-dev<br/>dev.dayflow.cloud"]
  L["로컬<br/>localhost:3000"] --> DS[("개발 Supabase")]
  D --> DS
  P --> PS[("운영 Supabase")]
  D --> TT["토스 테스트 키"]
  P --> TL["토스 라이브 키"]
```

| 항목 | 운영 | 개발 |
| --- | --- | --- |
| Vercel 프로젝트 (railit 팀) | `dayflow` | `dayflow-dev` |
| 배포 브랜치 | `main` | `develop` (이 프로젝트의 Production Branch) |
| 도메인 (DNS 는 가비아) | https://www.dayflow.cloud | https://dev.dayflow.cloud |
| Supabase | 운영 프로젝트 | 개발 프로젝트. 로컬도 여기에 붙는다 |
| 토스 키 | 라이브 (자동결제 계약 뒤) | 테스트 |
| `NEXT_PUBLIC_APP_ENV` | 비움 | `development` |
| `VERCEL_ENV` | `production` | `production` |
| 검색엔진 | 허용 | 전부 차단 |
| 화면 표시 | 없음 | 탭 제목 `[개발]`, 화면의 "개발" 표시 |
| Sentry environment | `production` | `development` |

**DB 적용 상태 (2026-12-30)**: 개발 DB 와 운영 DB 모두 마이그레이션 `0024` 까지 적용했다. 새 마이그레이션은 개발에 먼저, 운영은 배포하기 전에 적용하고 [release.sql](../supabase/checks/README.md) 로 확인한다.

### 운영과 개발을 가르는 값

개발 프로젝트도 `VERCEL_ENV` 가 `production` 이다. 그래서 코드는 `NEXT_PUBLIC_APP_ENV` 로만 구분한다(`src/lib/app-env.ts`).

```mermaid
flowchart LR
  A{"NEXT_PUBLIC_APP_ENV"} -- "production" --> P["운영"]
  A -- "그 밖의 값, 오타 포함" --> D["개발"]
  A -- "비어 있음" --> B{"로컬 next dev?"}
  B -- "예" --> D
  B -- "아니오" --> P
```

- 운영 프로젝트에는 `production` 도 적지 않고 비워 둔다. 적으면 운영 프로젝트의 Preview 오류도 Sentry 에 `production` 으로 잡힌다.
- 코드에서 환경을 나눌 때는 `isProductionAppEnv()` 를 쓴다. `VERCEL_ENV` 와 비교하지 않는다.
- 개발일 때 달라지는 것과 사이트 주소를 정하는 순서는 [환경과 배포](wiki/environments.md)에 있다.

## 2. 처음부터 다시 만들기

개발 환경을 새로 만들거나 잃어버렸을 때의 절차다. 위에서부터 차례로 한다. 스키마는 앱을 연결하기 전에 끝내야 한다. 대시보드 메뉴 이름은 바뀔 수 있으니 비슷한 항목을 찾는다.

```mermaid
flowchart LR
  A["Supabase 프로젝트<br/>스키마 · 탈퇴 함수"] --> B["Auth 주소"]
  B --> C["Google 로그인"]
  C --> D["Vercel 프로젝트"]
  D --> E["DNS (가비아)"]
  E --> F["환경 변수 · 토스"]
  F --> G["배포 · 확인"]
```

### 2.1 Supabase 프로젝트

- [ ] 새 프로젝트를 만든다. Region 은 Vercel 함수(`icn1`)와 같은 서울 `ap-northeast-2`. DB 비밀번호는 비밀번호 관리자에 둔다.
- [ ] Data API 와 `public` 스키마 노출은 기본값을 유지한다.
- [ ] [bootstrap README](../supabase/bootstrap/README.md) 순서대로 스키마를 만들고, `release.sql` 로 확인하고, Edge Function `delete-account` 를 배포한다.
- [ ] Project URL, anon(또는 publishable) 키, service_role 키를 2.6 에서 쓴다.

무료 플랜 프로젝트는 활동이 없으면 일시정지될 수 있다. [Supabase health](../.github/workflows/supabase-health.yml) 는 Actions secrets 에 등록한 프로젝트 하나만 점검한다. 개발 프로젝트가 멈추면 대시보드에서 복구한다.

### 2.2 Auth URL 설정

Authentication → URL Configuration:

| 항목 | 값 |
| --- | --- |
| Site URL | `https://dev.dayflow.cloud` |
| Redirect URLs | `https://dev.dayflow.cloud/**`, `http://localhost:3000/**` |

- Google 로그인·가입 확인·비밀번호 재설정은 모두 요청한 화면의 주소 + `/auth/callback` 으로 돌아온다(`src/lib/auth/flow.ts` 의 `authCallbackUrl`). 목록에 없는 주소는 Site URL 로 떨어진다.
- 그래서 로컬은 3000 포트만 쓴다. 3001 로 띄우면 로그인한 뒤 개발 서버로 튕긴다.
- Preview 배포에서도 로그인하려면 그 주소 패턴을 추가한다. 필요할 때만 넣는다.

### 2.3 Google 로그인

- [ ] Google Cloud Console 의 OAuth 2.0 클라이언트 → Authorized redirect URIs 에 `https://<project-ref>.supabase.co/auth/v1/callback` 을 추가한다. 기존 운영 URI 는 그대로 둔다.
- [ ] Supabase → Authentication → Providers → Google 을 켜고 그 클라이언트의 ID 와 Secret 을 넣는다. 화면에 나오는 Callback URL 이 위 주소와 같은지 본다.
- 운영과 같은 클라이언트를 쓴다면 Secret 을 새로 만들거나 지우지 않는다. 운영 로그인이 깨진다.

### 2.4 이메일과 비밀번호

SMTP, Email Templates, 비밀번호 규칙은 프로젝트마다 따로다. 운영에서 바꿨어도 개발에 복사되지 않는다.

- 기본 메일 발송기는 시간당 몇 통만 보낸다. 가입·재설정 메일을 자주 시험하면 SMTP 를 연결한다.
- 템플릿은 [README 의 권장 형태](../README.md#운영-전-supabase-설정)로 맞춘다.
- 비밀번호 최소 길이는 앱과 같은 8자로 둔다.

### 2.5 Vercel 프로젝트와 도메인

- [ ] railit 팀에서 같은 저장소(`railit-biz/Dayflow`)를 가져와 `dayflow-dev` 를 만든다. 리전과 Cron 은 저장소의 `vercel.json` 을 따른다.
- [ ] Production Branch 를 `develop` 으로 바꾼다. 첫 배포는 `main` 으로 만들어질 수 있다.
- [ ] Domains 에 `dev.dayflow.cloud` 를 추가하고, 화면에 나온 값으로 가비아 DNS 관리에 `dev` CNAME 레코드를 만든다. 가비아가 값을 거절하면 끝에 마침표(`.`)를 붙인다.
- 이 주소는 누구나 열고 가입할 수 있다. 막으려면 Deployment Protection 을 켠다.

### 2.6 환경 변수

개발 프로젝트는 Production 과 Preview 범위 모두에 개발 값을 넣는다. 각 변수의 뜻은 [.env.example](../.env.example) 에 있다.

| 변수 | 운영 `dayflow` | 개발 `dayflow-dev` |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 운영 프로젝트 | 개발 프로젝트 |
| `SUPABASE_SERVICE_ROLE_KEY` | 운영 프로젝트 | 개발 프로젝트 |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY` | `live_ck_…`, `live_sk_…` | `test_ck_…`, `test_sk_…` |
| `TOSS_WEBHOOK_SECRET` | 운영 웹훅의 보안 키 | 개발 웹훅의 보안 키 |
| `PORTONE_STORE_ID`, `PORTONE_CHANNEL_KEY`, `PORTONE_API_SECRET` (포트원을 쓸 때만) | 실연동 채널 | 테스트 채널 |
| `PORTONE_WEBHOOK_SECRET` (포트원을 쓸 때만) | 실연동 웹훅의 시크릿 | 테스트 웹훅의 시크릿 |
| `PORTONE_TEST` (포트원을 쓸 때만) | **비움** | `1` |
| `CRON_SECRET` | 운영 전용 값 | 개발 전용 값 |
| `DAYFLOW_PASSWORD_RECOVERY_SECRET` | 운영 전용 값 | 개발 전용 값 |
| `NEXT_PUBLIC_APP_ENV` | **비움** | `development` |
| `NEXT_PUBLIC_SITE_URL` | 비워도 된다 (`https://www.dayflow.cloud`) | Production 만 `https://dev.dayflow.cloud`. Preview 는 비움 |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | 선택 | 선택. 같은 Sentry 프로젝트여도 environment 로 갈린다 |
| `NEXT_PUBLIC_SHOW_TWEAKS` | 비움 | 선택 (`1`) |

- 비밀 값은 `openssl rand -hex 32` 로 환경마다 따로 만든다. 라이브 키는 운영 프로젝트에만 둔다.
- 값을 바꾼 뒤에는 다시 배포한다. `NEXT_PUBLIC_*` 는 빌드 때 고정된다.
- `NEXT_PUBLIC_APP_VERSION` 은 빌드가 넣고, `VITE_SUPABASE_*` 는 옛 이름이다. 둘 다 설정하지 않는다.

**토스 웹훅**: 개발자센터 웹훅 메뉴에 환경마다 `https://<도메인>/api/webhooks/toss` 를 등록하고 `PAYMENT_STATUS_CHANGED`, `BILLING_DELETED` 를 고른다. 결제 흐름은 [README](../README.md#결제-토스페이먼츠-자동결제)에 있다.

**포트원**: 토스 대신 쓸 때만 넣는다. 네 키를 한꺼번에 넣어야 하고, 일부만 넣으면 결제가 닫힌다. 웹훅 주소는 `https://<도메인>/api/webhooks/portone` 이다. 콘솔에서 할 일과 바꾸는 순서는 [포트원으로 바꾸기](wiki/billing.md#포트원으로-바꾸기).

### 2.7 Cron

`vercel.json` 이 매일 01:00 UTC(한국 10시)에 `/api/cron/billing` 을 부른다. 결제일이 된 구독을 청구하고 끝난 구독을 만료한다.

- Production 배포에서만 돈다. 개발 프로젝트는 `develop` 이 Production 이라 **개발 서버에서도 매일 돈다.** 개발 DB 와 테스트 키로 청구하므로 실제 돈은 나가지 않는다.
- Vercel 이 `Authorization: Bearer <CRON_SECRET>` 을 붙인다. 값이 없으면 503, 다르면 401 로 끝나고 아무도 청구되지 않는다.
- 바로 돌려 보려면 Vercel 프로젝트의 Cron Jobs 화면에서 실행하고 함수 로그의 결과를 본다.

### 2.8 배포 확인

- [ ] https://dev.dayflow.cloud 의 탭 제목이 `[개발] Dayflow — …` 다.
- [ ] `/robots.txt` 가 `Disallow: /` 만 내고 `/sitemap.xml` 이 비어 있다. 페이지에 `noindex, nofollow` 메타가 있다.
- [ ] Google 로그인 뒤 `https://dev.dayflow.cloud/dashboard` 로 돌아온다. `www` 로 가면 2.2 의 주소와 `NEXT_PUBLIC_SUPABASE_URL` 을 확인한다.
- [ ] 첫 가입 뒤 `profiles` 1행과 `categories` 21행이 생긴다.
- [ ] 설정 › 계정 · 결제에서 테스트 카드로 체험을 시작할 수 있다.
- [ ] 테스트 계정으로 계정 삭제가 된다.
- [ ] https://www.dayflow.cloud 에는 `[개발]` 이 없다.

전체 확인은 [수동 점검표](supabase-e2e-checklist.md)를 따른다.

### 2.9 대시보드에서 확인할 설정

저장소에서는 알 수 없는 값이다. 바꿨다면 여기에 결정을 적는다.

- **Preview 가 두 번 빌드된다.** 두 프로젝트가 같은 저장소를 보기 때문이다. Ignored Build Step 으로 한쪽을 끌 수 있다. 종료 코드 0 이면 건너뛰고 1 이면 빌드한다. 예: 개발 프로젝트가 `develop` 만 빌드하게 하려면 `[ "$VERCEL_GIT_COMMIT_REF" != "develop" ]`.
- **운영 프로젝트의 Preview 가 보는 DB.** Preview 범위에 운영 Supabase 값이 있으면 기능 브랜치가 운영 DB 를 읽고 쓴다. 운영 값은 Production 범위에만 두는 편이 안전하다.

## 3. 로컬 개발

- `.env` 에는 **개발** Supabase 값과 결제사 테스트 키를 넣는다(포트원이면 `PORTONE_TEST=1` 도). 운영 키는 두지 않는다.
- `NEXT_PUBLIC_APP_ENV` 와 `NEXT_PUBLIC_SITE_URL` 은 비운다. `next dev` 는 자동으로 개발 환경이고 주소는 `http://localhost:3000` 이다.
- 3000 포트가 사용 중이면 그 프로세스를 먼저 끈다.
- 로컬에서는 Cron 이 돌지 않고 결제사 웹훅도 오지 않는다. 청구 작업은 `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/billing` 으로 부른다. **개발 서버와 같은 DB** 라 그쪽 구독도 함께 청구된다.
- `pnpm dev:demo` 는 `.env` 와 상관없이 시드 데이터로 뜬다.

처음 띄우는 순서는 [시작하기](wiki/getting-started.md).

## 4. 평소 작업 흐름

```mermaid
flowchart LR
  F["feature/sangheon/기능<br/>fix/sangheon/기능"] -- "pnpm verify" --> D["develop<br/>개발 서버"]
  D -- "확인 뒤 병합" --> M["main<br/>운영"]
  H["hotfix/sangheon/이름<br/>main 에서 딴다"] --> M
  M -. "핫픽스 뒤 꼭 병합" .-> D
```

- 핫픽스 외에는 `main` 에 직접 커밋하지 않는다.
- 핫픽스 뒤 `main` 을 `develop` 에 병합하지 않으면 다음 배포에서 수정이 되돌아갈 수 있다.

### 스키마 변경

```mermaid
flowchart LR
  A["새 번호 파일"] --> B["pnpm test:db"]
  B --> C["개발 DB 적용<br/>release.sql"]
  C --> D["develop 병합 · 확인"]
  D --> E["운영 DB 적용<br/>release.sql"]
  E --> F["main 병합"]
```

- 적용은 사람이 한다. SQL Editor 나 [bootstrap README 5.2절](../supabase/bootstrap/README.md)의 `psql --file` 을 쓴다.
- DB 를 코드보다 **먼저** 바꾼다. 결제 코드는 새 열을 바로 읽으므로 순서가 바뀌면 결제가 멈춘다.
- `supabase db push` 는 쓰지 않는다. 개발 프로젝트에 CLI 이력이 없어 `0003` 부터 다시 적용하려 한다.
- 핫픽스에 마이그레이션이 있으면 개발 DB 에도 적용한다.
