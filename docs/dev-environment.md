# 운영 · 개발 환경 런북

> 작성: 2026-12-23 · 기준: 저장소 코드(`src/lib/app-env.ts`, `src/lib/site-url.ts`, `.env.example`, `vercel.json`)

Dayflow 는 운영과 개발 두 환경을 둔다. 같은 GitHub 저장소에 Vercel 프로젝트 두 개와 Supabase 프로젝트 두 개를 연결한다. 이 문서는 개발 환경을 처음 만드는 절차와 평소 브랜치·스키마 흐름을 다룬다.

- 빈 Supabase 프로젝트에 스키마를 만드는 SQL 절차는 [supabase/bootstrap/README.md](../supabase/bootstrap/README.md) 에 있다. 여기서는 순서만 적는다.
- 운영 Supabase 설정은 [README 의 운영 전 Supabase 설정](../README.md#운영-전-supabase-설정)을 따른다.
- 대시보드 메뉴 이름은 작성 시점 기준이다. *(이름이 바뀌었을 수 있음)* 표시가 붙은 메뉴는 화면에서 비슷한 항목을 찾는다.

## 1. 환경 한눈에

| 항목 | 운영 | 개발 |
| --- | --- | --- |
| 브랜치 | `main` | `develop` |
| Vercel 프로젝트 | 기존 운영 프로젝트 | 새 프로젝트 (예: `dayflow-dev`). Production Branch 가 `develop` |
| 도메인 | https://www.dayflow.cloud | https://dev.dayflow.cloud |
| Supabase 프로젝트 | 기존 운영 프로젝트 | 새 개발 프로젝트 (서울 `ap-northeast-2`) |
| `VERCEL_ENV` | `production` | `production` (develop 이 이 프로젝트의 Production 브랜치라서 같다) |
| `NEXT_PUBLIC_APP_ENV` | 비움 → `production` 으로 판정 | `development` (Production·Preview 모두) |
| 결제 키 (Toss) | 라이브 키 | 테스트 키 |
| 검색엔진 | 허용 (`robots.txt`·`sitemap.xml` 기존대로) | 전부 차단, sitemap 비움, `noindex, nofollow` |
| 탭 제목 | `Dayflow — …` | `[개발] Dayflow — …` |
| Sentry environment | `production` / Preview 는 `preview` | `development` |

로컬 `pnpm dev` 는 개발 Supabase 프로젝트에 붙고, 앱 환경은 자동으로 `development` 다(3절).

### 운영과 개발을 가르는 값: `NEXT_PUBLIC_APP_ENV`

개발 Vercel 프로젝트에서도 `VERCEL_ENV` 는 `production` 이다. 그래서 코드는 `VERCEL_ENV` 로 운영과 개발을 가르지 않는다. `src/lib/app-env.ts` 가 다음 순서로 정한다.

1. `NEXT_PUBLIC_APP_ENV` 가 비어 있지 않으면, 앞뒤 공백을 지우고 대소문자를 무시해 `production` 이면 운영, **그 밖의 값(`dev`, 오타 포함)은 모두 개발**이다. 애매하면 운영이 아닌 쪽으로 정해 개발 서버가 검색에 노출되지 않게 한다. 그래서 운영 프로젝트에는 아무 값도 넣지 않는다.
2. `NODE_ENV=development`(로컬 `next dev`)면 `development`.
3. 나머지는 `production`.

`development` 일 때 바뀌는 것:

- `app/robots.ts` 가 모든 경로를 막고, `app/sitemap.ts` 는 빈 목록을 낸다. `app/layout.tsx` 가 `robots: { index: false, follow: false }` 메타를 넣는다.
- 탭 제목 앞에 `[개발] ` 이 붙는다(루트 `title.default`·`title.template`).
- Sentry `environment` 태그가 `development` 다(`sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts`).
- `getSiteUrl()`(`src/lib/site-url.ts`)이 운영 도메인을 돌려주지 않는다. `NEXT_PUBLIC_SITE_URL` → (프로덕션 배포면) Vercel 이 알려 주는 프로젝트 프로덕션 도메인 `VERCEL_PROJECT_PRODUCTION_URL` → Vercel 배포 URL → `http://localhost:3000` 순서다.

주의:

- `NEXT_PUBLIC_` 값은 빌드할 때 번들에 들어간다. 값을 바꾸면 다시 배포해야 반영된다.
- 운영 프로젝트에는 `production` 도 적지 않고 비워 둔다. 적으면 운영 프로젝트의 Preview 배포도 Sentry 에 `production` 으로 잡힌다.
- 코드에서 운영·개발 분기가 필요하면 `isProductionAppEnv()` 를 쓴다. `VERCEL_ENV` 를 직접 비교하지 않는다.

## 2. 처음 한 번: 설정 순서

위에서부터 차례로 진행한다. Supabase 스키마는 앱을 연결하기 전에 끝내야 한다.

### 2.0 `develop` 브랜치

- [ ] `main` 에서 `develop` 을 만들어 GitHub 에 올린다. Vercel 에서 Production Branch 로 지정하려면 원격에 있어야 한다.

  ```sh
  git fetch origin
  git switch -c develop origin/main
  git push -u origin develop
  ```

- [ ] `NEXT_PUBLIC_APP_ENV` 처리 코드(`src/lib/app-env.ts` 등)가 `develop` 에 들어가 있어야 개발 서버가 검색 차단과 `[개발]` 표시를 한다. 이 코드가 아직 `main` 에 없으면 해당 브랜치를 먼저 `develop` 에 병합한다.

### 2.1 Supabase 개발 프로젝트

- [ ] Supabase 대시보드에서 새 프로젝트를 만든다. 이름 예: `dayflow-dev`. Region 은 Northeast Asia (Seoul), `ap-northeast-2` 다. Vercel 함수 리전(`vercel.json` 의 `icn1`)과 같은 서울이다.
- [ ] DB 비밀번호는 비밀번호 관리자에 보관한다. psql 로 마이그레이션을 적용할 때 쓴다.
- [ ] Data API 를 켜고 `public` 스키마를 노출하는 기본 설정을 유지한다([bootstrap README](../supabase/bootstrap/README.md) 8절).
- [ ] [supabase/bootstrap/README.md](../supabase/bootstrap/README.md) 순서대로 스키마를 만든다.
  1. (권장) 운영 프로젝트에서 `verify-base.sql` 을 실행해 `0000_base.sql` 의 재구성과 대조한다.
  2. 개발 프로젝트에 `supabase/bootstrap/0000_base.sql` 을 적용한다.
  3. `supabase/migrations/` 의 모든 파일을 파일명 순서대로 적용한다.
  4. `supabase/checks/release.sql` 을 실행해 [supabase/checks/README.md](../supabase/checks/README.md) 의 행 수와 결과를 확인한다.
  5. Edge Function `delete-account` 를 `--project-ref <개발 ref>` 로 배포한다.
- [ ] 키를 적어 둔다. Project Settings → API Keys *(이름이 바뀌었을 수 있음)* 에서 Project URL, anon(또는 publishable) 키, service_role 키를 2.6 에서 쓴다.

무료 플랜은 활성 프로젝트 수에 제한이 있고, 활동이 없으면 일시정지될 수 있다. [Supabase health](../.github/workflows/supabase-health.yml) 워크플로는 Actions secrets 에 등록한 프로젝트(운영) 하나만 점검한다. 개발 프로젝트가 일시정지되면 대시보드에서 복구한다.

### 2.2 Auth URL 설정

개발 Supabase → Authentication → URL Configuration *(이름이 바뀌었을 수 있음)*:

| 항목 | 값 |
| --- | --- |
| Site URL | `https://dev.dayflow.cloud` |
| Redirect URLs | `https://dev.dayflow.cloud/**`, `http://localhost:3000/**` |

- Google 로그인, 가입 확인 메일, 비밀번호 재설정 메일은 모두 요청한 화면의 origin 에 `/auth/callback`(필요하면 `?next=…`)을 붙인 주소로 돌아온다(`src/lib/auth/flow.ts` 의 `authCallbackUrl`). Redirect URLs 에 없는 주소는 Site URL 로 떨어진다.
- 로컬은 반드시 3000 포트로 띄운다. 3001 같은 다른 포트는 목록에 없어서 로그인 후 Site URL(개발 서버)로 튕긴다.
- 개발 프로젝트의 Preview 배포(`*.vercel.app`)에서도 로그인하려면 그 주소 패턴을 Redirect URLs 에 추가한다. 필요할 때만 넣는다.

### 2.3 Google 로그인

운영에서 쓰는 Google OAuth 클라이언트를 그대로 재사용한다.

- [ ] Google Cloud Console → APIs & Services → Credentials *(Google Auth Platform → Clients 로 바뀌었을 수 있음)* → 기존 OAuth 2.0 클라이언트 → Authorized redirect URIs 에 `https://<개발 project-ref>.supabase.co/auth/v1/callback` 을 추가한다. 운영 프로젝트의 URI 는 그대로 둔다.
- [ ] 개발 Supabase → Authentication → Sign In / Providers → Google *(이름이 바뀌었을 수 있음)* 을 켜고 운영과 같은 Client ID 와 Client Secret 을 넣는다. 이 화면에 나오는 Callback URL 이 위에서 추가한 URI 와 같은지 확인한다.
- 클라이언트 시크릿을 새로 만들거나 기존 시크릿을 지우지 않는다. 기존 시크릿이 바뀌면 운영 로그인이 깨진다.

### 2.4 이메일

- Supabase 기본 메일 발송기는 테스트용이다. 시간당 발송 수가 적고 받는 주소도 제한될 수 있다. 정확한 한도는 대시보드 안내를 확인한다.
- SMTP 설정은 프로젝트마다 따로다. 운영에 SMTP 를 연결했어도 개발 프로젝트에는 적용되지 않는다. 가입 확인·재설정 메일을 자주 시험하려면 개발 프로젝트에도 SMTP 를 연결한다(Authentication → Emails → SMTP Settings *(이름이 바뀌었을 수 있음)*).
- Email Templates 도 프로젝트마다 따로다. 운영 템플릿을 [README 권장 형태](../README.md#운영-전-supabase-설정)(`token_hash` 링크)로 바꿨다면 개발에도 똑같이 넣는다. 템플릿의 `{{ .SiteURL }}` 은 2.2 의 Site URL 이다.
- 그 밖의 Auth 설정(이메일 확인 필수 여부, 비밀번호 규칙 등)도 복사되지 않는다. 운영 화면과 비교해 맞춘다.

### 2.5 Vercel 개발 프로젝트

- [ ] Vercel → Add New… → Project → 같은 GitHub 저장소를 Import 한다. 이름 예: `dayflow-dev`. Framework 는 Next.js 로 잡힌다. 리전은 저장소의 `vercel.json`(`icn1`)을 따른다.
- [ ] 가져오기 화면에서 Environment Variables 를 입력할 수 있으면 2.6 의 개발 값을 미리 넣는다. 첫 배포는 기본 브랜치(`main`)로 만들어진다.
- [ ] Settings → Git → Production Branch 를 `develop` 으로 바꾼다 *(Settings → Environments → Production 의 브랜치 설정으로 옮겨졌을 수 있음)*.
- [ ] Settings → Domains 에서 `dev.dayflow.cloud` 를 추가한다. 대시보드가 보여 주는 DNS 레코드(보통 `dev` CNAME → `cname.vercel-dns.com`)를 `dayflow.cloud` 의 DNS 제공자에 만든다. 값은 대시보드에 나온 것을 그대로 쓴다.
- [ ] `develop` 에 커밋을 푸시해 Production 배포를 만든다. 확인은 2.8 을 따른다.
- `dev.dayflow.cloud` 는 기본적으로 누구나 열고 가입할 수 있다. 막으려면 Deployment Protection 설정을 확인한다. Production 도메인 보호 가능 범위는 요금제에 따라 다르다.

### 2.6 환경 변수

Vercel 변수는 Production / Preview / Development 범위를 고를 수 있다. 개발 프로젝트는 Production 과 Preview 모두에 개발 값을 넣는다. 운영 프로젝트의 기존 값은 아래 표에서 바꾸라고 적은 것 외에는 그대로 둔다.

| 변수 | 운영 프로젝트 | 개발 프로젝트 | 비고 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 운영 Supabase URL | 개발 Supabase URL | 필수 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 운영 anon 키 | 개발 anon 키 | 필수 |
| `SUPABASE_SERVICE_ROLE_KEY` | 운영 service_role | 개발 service_role | 서버 전용. 결제 webhook 의 플랜 갱신, 복구 서명 키 대체값 |
| `DAYFLOW_PASSWORD_RECOVERY_SECRET` | 운영 전용 값 | 개발 전용 값 | `openssl rand -hex 32` 로 따로 만든다. 환경끼리 공유하지 않는다 |
| `NEXT_PUBLIC_SITE_URL` | 기존 값 유지 (비우면 Production 배포는 `https://www.dayflow.cloud`) | Production: `https://dev.dayflow.cloud` · Preview: 비움 | Preview 는 비우면 그 배포 주소를 쓴다 |
| `NEXT_PUBLIC_APP_ENV` | 비움 | `development` (Production·Preview) | 1절 |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | 선택 | 선택 | DSN 을 비우면 Sentry 를 쓰지 않는다. 같은 Sentry 프로젝트를 써도 environment 태그로 갈린다 |
| `NEXT_PUBLIC_SHOW_TWEAKS` | 비움 | 선택: `1` | Tweaks 패널(데모 데이터 전환)을 띄운다 |
| `LEMONSQUEEZY_*`, `LEMONSQUEEZY_WEBHOOK_SECRET`, `TOSS_WEBHOOK_SECRET` | 기존 값 | 비움 | 비우면 `/api/checkout` 501, webhook 503. 결제 코드는 별도 브랜치에서 바뀌는 중이다 |

- `NEXT_PUBLIC_APP_VERSION` 은 `next.config.ts` 가 `package.json` 버전으로 넣는다. 설정하지 않는다.
- `VITE_SUPABASE_*` 는 레거시 대체값이다. 새 프로젝트에는 넣지 않는다.
- 값을 바꾼 뒤에는 다시 배포한다(`NEXT_PUBLIC_` 값은 빌드 때 고정된다).

**토스 자동결제** — 개발 프로젝트에는 테스트 키만 넣는다. 라이브 키는 운영 프로젝트에만 둔다.

| 변수 | 운영 프로젝트 | 개발 프로젝트 | 비고 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY` | `live_ck_…` (계약 후) | `test_ck_…` | API 개별 연동 키 |
| `TOSS_SECRET_KEY` | `live_sk_…` (계약 후) | `test_sk_…` | 서버 전용. 비우면 `/api/billing/*` 501 |
| `CRON_SECRET` | 운영 전용 값 | 개발 전용 값 | `openssl rand -hex 32`. 청구 작업 호출 확인용 |

### 2.7 Cron

- `vercel.json` 이 매일 01:00 UTC(한국 10시)에 `/api/cron/billing` 을 부른다. 체험이 끝났거나 결제일이 지난 구독을 청구한다.
- Vercel Cron Jobs 는 Production 배포에서만 실행된다. 개발 프로젝트는 `develop` 이 Production 브랜치이므로 `vercel.json` 에 적은 cron 이 개발 서버에서도 실행된다. 대상은 개발 Supabase 와 테스트 결제 키다.
- Preview 배포에서는 cron 이 실행되지 않는다.
- 요금제에 따른 실행 빈도 제한은 두 프로젝트에 각각 적용된다.

### 2.8 첫 배포 확인

- [ ] https://dev.dayflow.cloud 탭 제목이 `[개발] Dayflow — …` 다.
- [ ] `/robots.txt` 가 `User-Agent: *` / `Disallow: /` 만 내고, `/sitemap.xml` 에 주소가 없다.
- [ ] 페이지 소스에 `<meta name="robots" content="noindex, nofollow">` 가 있다.
- [ ] Google 로그인 후 `https://dev.dayflow.cloud/dashboard` 로 돌아온다. `www` 로 가면 2.2 의 Site URL·Redirect URLs 와, 개발 프로젝트의 `NEXT_PUBLIC_SUPABASE_URL` 이 개발 Supabase 주소인지 확인한다. 로그인 복귀 주소는 브라우저의 현재 주소로 정해지므로 `NEXT_PUBLIC_SITE_URL` 과는 상관없다.
- [ ] 첫 가입 후 개발 Supabase 에 `profiles` 1행과 `categories` 21행이 생긴다([bootstrap README](../supabase/bootstrap/README.md) 6.2절).
- [ ] 테스트 계정으로 설정 › 데이터 › 위험 구역 › 계정 삭제가 동작한다(`delete-account` 배포 확인).
- [ ] Sentry 를 설정했다면 개발 서버 오류가 `development` environment 로 들어온다.
- [ ] https://www.dayflow.cloud 는 그대로다. 탭 제목에 `[개발]` 이 없고 `robots.txt` 도 기존과 같다.

### 2.9 정해야 할 것

- **기능 브랜치 Preview 가 두 번 빌드된다.** 두 프로젝트가 같은 저장소에 연결돼 있어 기능 브랜치를 푸시할 때마다 양쪽에서 Preview 를 만든다. Settings → Git → Ignored Build Step *(이름·위치가 바뀌었을 수 있음)* 으로 한쪽을 끌 수 있다. 명령이 종료 코드 0 이면 빌드를 건너뛰고 1 이면 빌드한다. 예를 들어 개발 프로젝트가 `develop` 만 빌드하게 하려면 `[ "$VERCEL_GIT_COMMIT_REF" != "develop" ]` 를 쓴다.
- **운영 프로젝트 Preview 의 DB.** 운영 프로젝트 Preview 범위에 운영 Supabase 값이 들어 있으면 기능 브랜치 Preview 가 운영 DB 를 읽고 쓴다. Preview 를 개발 프로젝트에서만 만들지, 운영 프로젝트 Preview 범위를 개발 Supabase 값으로 바꿀지 정한다. 어느 쪽이든 Auth Redirect URLs 와 맞춘다.

## 3. 로컬 개발

- `.env` 에는 **개발** Supabase 프로젝트 값을 넣는다. 운영 키, 특히 `SUPABASE_SERVICE_ROLE_KEY` 는 로컬에 두지 않는다.
- `NEXT_PUBLIC_APP_ENV` 와 `NEXT_PUBLIC_SITE_URL` 은 비운다. `next dev` 는 `NODE_ENV=development` 라 앱 환경이 `development` 가 되고, 사이트 주소는 `http://localhost:3000` 이 된다.
- 개발 서버는 3000 포트로 띄운다. 3000 이 사용 중이면 Next 가 다른 포트로 띄우므로 기존 프로세스를 먼저 끈다.

  ```sh
  pnpm dev
  # pnpm 이 PATH 에 없으면 같은 명령을 직접 실행한다
  NODE_OPTIONS=--max-http-header-size=32768 ./node_modules/.bin/next dev
  ```

- 로컬에서도 탭 제목에 `[개발] ` 이 붙고 검색엔진 차단 응답이 나온다.
- `pnpm dev:demo` 는 키 없이 시드 데이터로 실행한다. Supabase·Sentry 값을 비운 채 띄우므로 `.env` 내용과 상관없다.

## 4. 평소 작업 흐름

```
feature/sangheon/<기능> ──병합──▶ develop ──(dev.dayflow.cloud 확인)──▶ main ──▶ www.dayflow.cloud
hotfix/sangheon/<이름> (main 에서) ──▶ main ──▶ main 을 develop 에 병합
```

### 기능 개발

1. `develop` 에서 `feature/sangheon/<기능>` 또는 `fix/sangheon/<기능>` 을 딴다.
2. `pnpm verify` 가 통과하면 `develop` 에 병합해 푸시한다. 개발 서버에 배포된다.
3. https://dev.dayflow.cloud 에서 확인한다.
4. `develop` 을 `main` 에 병합해 푸시한다. 운영에 배포된다. 핫픽스 외에는 `main` 에 직접 커밋하지 않는다.

### 스키마 변경

1. `supabase/migrations/` 에 다음 번호의 파일을 추가한다.
2. 개발 Supabase 에 먼저 적용한다(SQL Editor 또는 [bootstrap README](../supabase/bootstrap/README.md) 5.2절의 `psql --file`). `release.sql` 로 확인한다.
3. 코드를 `develop` 에 병합하고 개발 서버에서 확인한다.
4. `main` 에 병합하기 **전에** 운영 Supabase 에 같은 파일을 적용하고 `release.sql` 로 확인한다. 그다음 `develop` 을 `main` 에 병합한다.

- 적용은 수동이다. 개발 프로젝트는 bootstrap 절차로 만들어 Supabase CLI 마이그레이션 이력이 없다. `supabase db push` 를 쓰지 않는다(bootstrap README 9절).

### 핫픽스

1. `main` 에서 `hotfix/sangheon/<이름>` 을 딴다.
2. `pnpm verify` 가 통과하면 `main` 에 병합해 푸시한다. 운영에 배포된다.
3. `main` 을 `develop` 에 병합해 푸시한다. 빠뜨리면 다음 `develop` → `main` 병합 때 수정이 충돌하거나 되돌아갈 수 있다.

- 핫픽스에 마이그레이션이 있으면 운영 적용 후 개발 프로젝트에도 적용한다.
