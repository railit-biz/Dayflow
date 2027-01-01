# Supabase 구조

Supabase 가 Dayflow 에서 맡는 일과 스키마의 큰 그림, 설계 결정, 남은 일을 적는다. 테이블·컬럼·마이그레이션 목록은 [개발 위키 DB](wiki/database.md), 도메인 타입과 컬럼의 대응은 [schema-alignment.md](schema-alignment.md) 에 있다. 기준은 `supabase/migrations/` 의 `0026` 까지다.

## 한눈에

```mermaid
flowchart LR
  B["브라우저"] -- "로그인" --> A["Auth<br/>이메일 · Google"]
  B -- "내 기록만<br/>RLS" --> R[("기록 테이블")]
  B -- "탈퇴" --> F["Edge Function<br/>delete-account"]
  S["Next.js 서버"] -- "service_role" --> P[("결제 테이블<br/>profiles.plan")]
  F --> A
```

| 항목 | 지금 |
| --- | --- |
| 프로젝트 | 운영과 개발이 따로다([환경](dev-environment.md)) |
| public 테이블 | 20개: `profiles`, 기록 10, 메모 공유 1, 구글 캘린더 1, 규칙·목표 3, 결제 3, `webhook_events` |
| RPC | `post_due_ledger_rules()`(로그인 사용자), `billing_record_refunds()`(결제 서버) |
| Edge Function | [delete-account](../supabase/functions/delete-account/README.md) 하나 |
| 쓰지 않는 것 | Storage, Realtime, View, 추가 확장, DB 예약 작업 |
| 타입 | `src/data/source/db.types.ts`. 마이그레이션과 같은 커밋에서 손으로 맞춘다 |

`profiles`, `set_updated_at()`, 가입 트리거는 `0003` 이전에 저장소 밖에서 만들었다. 새 프로젝트용 재구성은 [bootstrap README](../supabase/bootstrap/README.md) 에 있다.

## 누가 무엇을 바꿀 수 있나

```mermaid
flowchart TD
  U["로그인 사용자"] --> A["기록 10개 테이블<br/>기본 4정책"]
  U --> B["규칙 · 목표 3개<br/>정해진 열만 쓰기"]
  U --> C["profiles<br/>plan 은 트리거가 되돌림"]
  U -. "권한 없음" .-> D["billing_* · webhook_events"]
  S["service_role<br/>결제 서버"] --> C
  S --> D
```

- 정책 식은 `(select auth.uid())` 로 감싼다. 행마다 다시 계산하지 않게 하려는 것이다(`0006`).
- `profiles.plan`·`plan_updated_at` 은 로그인 사용자가 바꿔도 `0013` 트리거가 조용히 되돌린다.
- 사용자가 쓰는 글자 열과 환경설정에는 크기 상한이 있다(`0024`, [상한 표](wiki/database.md#글자-크기-상한-0024)).
- 결제 테이블에는 빌링키가 있어 정책을 만들지 않고 권한도 회수했다(`0019`, `0020`). 화면은 `/api/billing` 이 골라 준 값만 받는다.
- 이 상태가 실제 DB 와 같은지는 [release.sql](../supabase/checks/README.md) 이 확인한다.

## 결제 테이블

```mermaid
flowchart LR
  U["auth.users"] -- "탈퇴하면 삭제" --> S["billing_subscriptions<br/>사용자마다 한 행"]
  U -- "탈퇴하면 user_id 만 비움" --> P["billing_payments<br/>청구 시도마다 한 행"]
  P --> R["billing_refunds<br/>취소마다 한 행"]
```

구독 상태는 `src/lib/billing/cycle.ts` 가 정한다.

```mermaid
stateDiagram-v2
  [*] --> none
  none --> trialing: 카카오페이 등록, 7일 체험
  trialing --> active: 첫 청구 성공
  trialing --> past_due: 청구 실패
  active --> active: 매월·매년 청구 성공
  active --> past_due: 청구 실패
  past_due --> active: 다시 청구 성공
  past_due --> expired: 3번 연속 실패, 해지, 유예 지남
  trialing --> canceled: 해지
  active --> canceled: 해지
  canceled --> active: 기간 안에 다시 구독
  canceled --> expired: 기간이 끝남
  active --> expired: 전액 환불
  expired --> active: 다시 가입, 바로 청구
```

Pro 를 쓰는 상태는 `trialing`·`active`·`past_due` 와 기간이 남은 `canceled` 다.

| 열 | 왜 있나 |
| --- | --- |
| `billing_subscriptions.pending_order_id` | 결과를 모르는 청구의 주문번호. 값이 있으면 새 청구를 시작하지 않아 두 번 청구되지 않는다 |
| `billing_subscriptions.plan_off_at` (`0022`) | 구독은 끝났는데 플랜을 아직 내리지 못한 시각. 다음 청구 작업이 이어서 내린다 |
| `billing_subscriptions.cancel_requested_at` (`0023`) | 결제 결과를 확인하는 동안 받아 둔 해지. `pending_order_id` 가 있을 때만 값이 있다. 결제됐으면 그 기간 끝에, 아니면 바로 해지한다 |
| `billing_subscriptions.trial_used` | 무료 체험은 계정마다 한 번 |
| `billing_payments.period_end` | 이 결제로 산 기간의 끝. 환불할 때 지금 쓰는 결제인지 가른다 |
| `billing_payments.refund_applied_at` (`0020`) | 환불에 따른 구독·플랜 처리를 마친 시각. 비어 있으면 다시 실행해 마저 한다 |
| `billing_refunds.transaction_key` | 결제사가 취소마다 주는 번호. 같은 취소가 여러 번 와도 한 번만 남는다 |

- 환불은 `billing_record_refunds()` 로만 기록한다. 환불 합계와 목록이 한 트랜잭션에서 맞춰진다.
- `profiles.plan_updated_at` 은 "지금 플랜을 만든 일이 일어난 시각" 이다. 늦게 도착한 옛 변경이 새 플랜을 덮지 않는다(`src/lib/payments/plan-sync.ts`).

## 무료 한도

한도는 화면 상수와 DB 트리거 두 곳에 있다. 트리거는 새 행을 넣은 뒤에만 세므로, 무료로 돌아가도 기존 기록은 고칠 수 있다.

| 대상 | 무료 | Pro | DB |
| --- | --- | --- | --- |
| 스티커 | 3 | 12 | `check_sticky_plan_limit()` (`0015`) |
| 반복 거래, 예산 | 종류별 3 | 제한 없음 | `check_ledger_quota()` (`0016`) |
| 자동 분류 | 5 | 제한 없음 | `check_category_rule_limit()` (`0017`) |
| 저축 목표 | 1 | 제한 없음 | `check_savings_limit()` (`0018`) |

`post_due_ledger_rules()` 는 한도를 넘는 반복 거래를 멈춰 두고, Pro 가 되거나 한도 안으로 들어오면 밀린 달을 한꺼번에 기록한다(`0021`).

## 인증

| 흐름 | 경로 |
| --- | --- |
| 가입 | `signUp` → DB 트리거가 `profiles` 1행과 분류 21개를 만든다 |
| Google · 메일 링크 | 모두 `/auth/callback` 으로 돌아온다(`code` 또는 `token_hash`) |
| 비밀번호 재설정 | 서버가 메일을 보내고 서명한 쿠키로 요청을 확인한다. 화면은 10분 동안만 쓸 수 있다(`src/lib/auth/recovery.ts`) |
| 보호 라우트 | `proxy.ts` 가 `/dashboard/*` 진입 전에 세션을 갱신하고 확인한다 |
| 탈퇴 | Edge Function `delete-account` |

비밀번호는 8자 이상이다(`MIN_PASSWORD_LENGTH`). 로그인은 예전의 짧은 비밀번호도 받는다. 환경별 대시보드 설정은 [README](../README.md#운영-전-supabase-설정)와 [환경 문서](dev-environment.md#22-auth-url-설정)에 있다.

## 설계 결정

| 결정 | 이유 |
| --- | --- |
| 기록 테이블의 소유 열은 `auth.users` 를 직접 가리킨다 | 탈퇴할 때 한 번의 삭제로 모두 지워진다 |
| 분류는 이름으로 찾고 없으면 만든다. `unique (user_id, kind, name)` | 두 탭에서 같은 분류를 만들어도 하나만 남는다 |
| 계산기와 이미지 도구는 DB 를 쓰지 않는다 | 저장할 것이 없다. 필요해지면 그때 테이블을 만든다 |
| 외래 키에는 단독 인덱스를 둔다 (`0007`) | `(user_id, category_id)` 처럼 앞이 `user_id` 인 인덱스는 외래 키 조회에 쓰이지 않는다 |
| 결제 웹훅의 수신 기록을 남기지 않는다 | 웹훅마다 포트원에 다시 조회하고 결과를 멱등하게 반영하므로 중복이 문제되지 않는다 |

## 남은 일

| 항목 | 내용 |
| --- | --- |
| 운영 DB 적용 | 배포 전에 `release.sql` 로 어디까지 됐는지 보고 나머지를 순서대로 적용한다 |
| `profiles` 외래 키 | 운영에 `on delete cascade` 가 있는지 `verify-base.sql` 로 확인한다. 없으면 탈퇴가 실패하거나 행이 남는다 |
| `webhook_events` | 읽고 쓰는 코드가 없다. 정리하려면 새 마이그레이션으로 지우고 `release.sql`·`db.types.ts` 도 함께 고친다 |
| `accounts` | 만드는 화면이 없다. 거래 조회의 join 에만 쓰인다 |
| `pinned_info.value` | 평문이다. `is_secret` 은 표시일 뿐 암호화하지 않는다 |
| `plan_updated_at` 컬럼 주석 | `0011` 의 "처리 시각" 은 낡았다 |
