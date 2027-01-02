# delete-account Edge Function

회원 탈퇴를 처리하는 Supabase Edge Function 이다. 호출한 사람의 토큰으로 본인을 확인하고, service role 로 `auth.users` 의 그 행을 지운다. 나머지 기록은 외래 키를 따라 함께 지워진다. 코드는 [index.ts](index.ts) 하나다.

```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as 탈퇴 창
  participant F as delete-account
  participant A as Supabase Auth
  participant D as DB
  U->>M: "삭제" 입력 (비밀번호 사용자는 비밀번호도)
  M->>A: 비밀번호 재확인
  M->>F: POST + 로그인 토큰
  F->>A: getUser 로 본인 확인
  F->>F: 비밀번호 계정이면 최근 로그인 시각 확인
  F->>A: deleteUser
  A->>D: auth.users 행 삭제
  D->>D: 기록 연쇄 삭제
  F-->>M: ok
  M->>U: 로그아웃하고 첫 화면으로
```

| 항목 | 내용 |
| --- | --- |
| 화면 | PC 설정 › 데이터 › 위험 구역(`src/screens/settings/sections/Data.tsx`), 모바일 프로필(`src/screens/mobile/screens/Profile.tsx`). 둘 다 `src/screens/settings/DeleteAccountModal.tsx` 를 연다 |
| 호출 | `useAuth().deleteAccount()` (`src/data/auth.ts`) |
| 런타임 | Deno. `pnpm verify` 는 이 폴더를 검사하지 않는다(`tsconfig.json`·`.eslintrc.cjs` 에서 제외) |
| 배포 | 자동 배포가 없다. 사람이 CLI 로 한다 |

## 본인 확인

- 비밀번호가 있는 계정은 `삭제` 입력과 현재 비밀번호, Google 전용 계정은 `삭제` 입력만 받는다. 인증 수단을 확인하지 못하면 비밀번호를 요구한다(`src/lib/auth/hasPassword.ts`).
- 비밀번호가 있는 계정은 **서버에서도** 확인한다. 화면의 재확인으로 새로 받은 토큰의 `amr` 에 5분 안의 `password` 시각이 있어야 지운다(`recent-auth.ts`). 아니면 401 `reauthentication required`.
- Google 전용 계정은 유효한 토큰만 본다. 화면에 다시 로그인하는 단계가 없어 요구하면 탈퇴할 수 없다.
- 직접 부르면 실제로 지워지므로 테스트 계정으로만 시험한다. 삭제 실패의 원인은 함수 로그에만 남고 응답은 고정 문구다.
- 지우는 대상은 토큰의 주인뿐이다. 요청으로 다른 사용자를 지정할 수 없다.

## 지워지는 것과 남는 것

```mermaid
flowchart LR
  U["auth.users 행 삭제"] --> A["함께 삭제<br/>기록 · 규칙 · 목표<br/>자동결제 구독과 빌링키"]
  U --> B["이름표만 지움<br/>결제 기록의 user_id"]
  U -.-> C["건드리지 않음<br/>포트원에 등록된 빌링키<br/>브라우저에 저장된 값"]
```

| 대상 | 결과 | 근거 |
| --- | --- | --- |
| 기록 테이블 10개, `ledger_rules`, `category_rules`, `savings_goals`, `note_shares`, `google_calendar_connections` | 삭제 | `on delete cascade` (`0003`, `0004`, `0016`~`0018`, `0025`, `0026`). 구글 권한은 화면이 함수를 부르기 전에 취소한다(`src/lib/google-calendar/revoke.ts`) |
| `profiles` | 삭제. 단 운영의 외래 키는 저장소로 확인할 수 없다. [verify-base.sql](../../bootstrap/verify-base.sql) 결과의 `profiles_id_fkey` 에 `ON DELETE CASCADE` 가 있는지 본다. 없으면 삭제가 실패(500)하거나 행이 남는다 | `0000_base.sql` 은 재구성본 |
| `billing_subscriptions` | 삭제. 빌링키도 사라져 더 청구되지 않는다 | `0019` 의 `on delete cascade` |
| `billing_payments`, `billing_refunds` | 거래 기록이라 남긴다. `user_id` 만 비운다 | `0019` 의 `on delete set null`, `0020` |
| 포트원에 등록된 빌링키 | **남는다.** 함수는 포트원을 부르지 않는다. 먼저 구독을 해지하면 그때 포트원에서도 지운다(예전 토스 카드는 토스 상점관리자에서 지운다) | `src/lib/billing/service.ts` 의 `cancel` |
| `webhook_events` | 그대로. 사용자를 가리키는 열이 없다 | `0012` |
| localStorage `dayflow.preferences`, `dayflow.rememberedEmail` | 그대로 | `src/store/preferences.ts`, `src/screens/auth/useAuthForms.ts` |

탈퇴 창에는 구독 해지나 남은 이용 기간에 대한 안내가 없다.

## 응답

| 조건 | 상태 | 본문 |
| --- | --- | --- |
| `OPTIONS` | 200 | `ok` |
| `POST` 가 아님 | 405 | `method not allowed` |
| `Authorization: Bearer` 가 없음 | 401 | `missing authorization` |
| 환경 변수가 빠짐 | 500 | `server not configured` |
| 토큰이 유효하지 않음 | 401 | `invalid token` |
| 비밀번호 계정인데 5분 안에 다시 확인하지 않음 | 401 | `reauthentication required` |
| 삭제 실패·그 밖의 예외 | 500 | `delete failed` |
| 성공 | 200 | `{"ok":true}` |

실패는 `{"error": "..."}` 로 온다. 삭제 실패의 원인은 함수 로그에서 본다. 화면은 원인 없이 "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해주세요." 만 보여 주고 로그인 상태를 유지한다.

## 배포

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` 를 읽는다. 하나라도 없으면 모든 삭제가 500 이다. 운영과 개발 프로젝트에 **각각** 배포하고, 헷갈리지 않도록 `supabase link` 대신 명령마다 대상을 적는다.

```sh
supabase secrets list --project-ref <project-ref>            # 세 이름이 모두 있는지 확인
supabase functions deploy delete-account --project-ref <project-ref>
```

- 목록에 없는 값은 `supabase secrets set <이름>=<값> --project-ref <project-ref>` 로 넣는다. 값은 그 프로젝트의 키다.
- `supabase/config.toml` 은 저장소에 없다. 함수가 직접 토큰을 확인하므로 게이트웨이의 JWT 검증 설정과 상관없이 잘못된 토큰으로는 지울 수 없다.
- 배포한 뒤 테스트 계정으로 [수동 점검표](../../../docs/supabase-e2e-checklist.md)의 계정 삭제 절을 확인한다.
