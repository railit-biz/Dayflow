# Supabase 배포 전 읽기 전용 점검

[release.sql](release.sql)은 마이그레이션이 대상 DB 에 제대로 적용됐는지 시스템 카탈로그만 읽어 확인한다. 사용자 기록은 읽지도 바꾸지도 않는다. 기준은 `supabase/migrations/` 의 `0027` 까지다.

```mermaid
flowchart LR
  A["마이그레이션 적용"] --> B["release.sql 실행"]
  B --> C{"20행 모두<br/>expected structure?"}
  C -- "예" --> D["코드 배포"]
  C -- "아니오" --> E["아래 표에서<br/>빠진 마이그레이션 확인"]
  E --> A
```

## 실행

앱을 배포하기 전에 대상 프로젝트의 Supabase SQL Editor 에서 실행한다. `psql` 로 할 때는 세션을 읽기 전용으로 연다.

```sh
PGOPTIONS='-c default_transaction_read_only=on' \
  psql "$DB_URL" --no-psqlrc --set=ON_ERROR_STOP=1 --file=supabase/checks/release.sql
```

- 결과는 테이블마다 한 행, 모두 **20행**이다. 모든 행의 `structural_check` 가 `expected structure` 인지 본다. `psql` 이 성공으로 끝났다는 것은 쿼리가 돌았다는 뜻일 뿐이다.
- 한 행에는 처음 걸린 문제 하나만 나온다. 고친 뒤 다시 실행한다.
- `details` 열에는 정책의 식과 역할이 나온다. `(select auth.uid())` 형태인지 눈으로 확인한다.

## 결과 해석

공통

| 결과 | 뜻 |
| --- | --- |
| `missing table` | 테이블이 없다. 결제 테이블이면 `0019`(`billing_subscriptions`·`billing_payments`)나 `0020`(`billing_refunds`)이 빠졌다 |
| `RLS disabled` | RLS 가 꺼져 있다 |
| `check policy coverage` | 기본 4정책(select·insert·update·delete)이 아니다 |
| `unexpected policy` | service_role 전용 테이블(`webhook_events`, `billing_*`, `google_calendar_connections`)에 정책이 있다 |

기록·플랜

| 결과 | 뜻 | 파일 |
| --- | --- | --- |
| `check signup trigger` | `auth.users` 에서 `handle_new_user()` 를 부르는 트리거가 정확히 하나가 아니거나, 켜진 `after insert` 행 트리거가 아니다. 이름은 보지 않는다. 둘 이상이면 모든 가입이 실패한다. 새 프로젝트는 [0000_base.sql](../bootstrap/0000_base.sql), 운영은 [verify-base.sql](../bootstrap/verify-base.sql) 결과와 대조한다 | `0000`, `0004` |
| `check webhook primary key` | 기본 키가 `(provider, event_id)` 가 아니다 | `0012` |
| `check profile delete` | 사용자가 자기 `profiles` 행을 지울 수 있다. 플랜을 바꾼 시각이 지워진다 | `0027` |
| `check plan trigger` | `profiles_protect_plan` 이 없거나 꺼져 있다. 사용자가 자기 플랜을 바꿀 수 있다 | `0013` |
| `check counterparty column` | `transactions.counterparty` 가 기본값 없는 nullable `text` 가 아니다 | `0014` |
| `check sticky limit trigger` | 스티커 한도 트리거가 없거나 꺼져 있다 | `0015` |
| `check rule policy` | `ledger_rules`·`category_rules`·`savings_goals` 에 `ALL` 정책이 정확히 하나가 아니다 | `0016`~`0018` |
| `check google calendar grants` | `google_calendar_connections` 를 `anon`·`authenticated` 가 읽거나 쓸 수 있거나 `service_role` 이 쓸 수 없다 | `0026` |
| `check note share access` | `note_shares` 의 정책이 하나가 아니거나, `anon` 에게 표 권한이 있거나, `authenticated` 가 주소를 직접 정할 수 있거나, `get_shared_note(text)` 가 없거나 `anon` 이 실행할 수 없다 | `0025` |
| `check rule limit trigger` | 위 세 테이블의 한도 함수를 부르는 켜진 `after insert` 행 트리거가 없다 | `0016`~`0018` |
| `check ledger posting function` | `post_due_ledger_rules()` 가 없거나, `security definer` 이거나, `authenticated` 가 실행할 수 없거나 `anon` 이 실행할 수 있다 | `0016` |
| `check ledger posting version` | 함수가 `0016` 판이다. 무료 한도를 넘는 반복 거래가 달을 건너뛴다. 본문으로 구분하므로 이 함수를 다시 고치면 점검도 함께 고친다 | `0021` |
| `check ledger grants` | `authenticated` 의 `ledger_rules` 권한이 select·delete, `insert(kind, label, category, amount, billing_day, next_month)`, `update(amount, next_month)` 와 다르거나 `anon` 에게 권한이 있다 | `0016` |
| `check text size limits` | 글자 크기 제약 `<표>_<열>_size` 가 없거나 상한이 다르다. 사용자가 쓰는 테이블 14개에서 본다. 기존 행까지 검증됐는지(`not valid`)는 보지 않는다 | `0024` |

결제

| 결과 | 뜻 | 파일 |
| --- | --- | --- |
| `check billing grants` | `anon`·`authenticated` 에게 권한이 하나라도 있거나(빌링키가 새어 나갈 수 있다), `service_role` 이 읽고 쓸 수 없다 | `0019`, `0020` |
| `check billing columns` | 나중에 추가한 열이 없거나 타입이 다르다. `billing_payments` 는 `0020`(환불 합계·영수증), `billing_subscriptions` 는 `0022`(`plan_off_at`)나 `0023`(`cancel_requested_at`) | `0020`, `0022`, `0023` |
| `check billing constraints` | 기본 키·외래 키·검사 제약이 없거나, 탈퇴할 때의 동작(구독은 삭제, 결제 기록은 `user_id` 만 비움)이 다르다 | `0019`, `0020`, `0023` |
| `check billing updated_at trigger` | `updated_at` 트리거가 없거나 꺼져 있다 | `0019` |
| `check refund function` | `billing_record_refunds(text, jsonb)` 가 없거나, `security definer` 이거나, `service_role` 만 실행할 수 있는 상태가 아니다 | `0020` |

## 고칠 때

새 마이그레이션이 테이블·트리거·권한을 바꾸면 같은 커밋에서 `release.sql` 의 기대값과 이 문서의 행 수·표를 고친다. 바꾼 점검은 임시 DB 에서 "적용 전에는 걸리고 적용 후에는 통과하는지" 를 모두 확인한다. 임시 DB 를 띄우는 방법은 [scripts/test-db.sh](../../scripts/test-db.sh) 를 참고한다.
