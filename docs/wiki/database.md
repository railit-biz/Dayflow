# DB

[← 위키 홈](README.md)

Supabase(PostgreSQL) 스키마의 테이블·마이그레이션·트리거·RPC·RLS 규칙과 앱이 행을 도메인 객체로 바꾸는 경로를 정리한다. 스키마를 바꾸거나, 어떤 데이터가 어느 테이블에 있는지 찾거나, 권한 오류를 추적할 때 읽는다. 도메인 필드 ↔ 컬럼 대응표는 [docs/schema-alignment.md](../schema-alignment.md) 에 있다.

## 한눈에

- 스키마 원본: `supabase/migrations/` 의 `0003` ~ `0027` (현재 최신 `supabase/migrations/0027_profiles_no_delete.sql`).
- 적용 상태: 개발 DB 에는 2026-12-29 에 `0024` 까지 적용했다. 운영 DB 까지 `0026` 을 적용했다(2027-01-02). `0027` 은 아직 적용하지 않았다. 운영은 [release.sql](../../supabase/checks/README.md) 로 확인한다. 결제를 여는 순서는 [결제](billing.md#배포-순서).
- `0003` 이전 기본 객체(`profiles`, `set_updated_at()`, 첫 `handle_new_user()`, 가입 트리거)는 **저장소 밖에서 만들어졌다**(`0001`·`0002` 라는 파일은 git 이력에도 없다). `supabase/bootstrap/0000_base.sql` 이 이를 재구성한 판이다(운영에는 실행하지 않는다). 근거와 추정 항목은 [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md) 3·10절.
- public 테이블 20개. 15개는 사용자 소유 행이고 RLS 로 본인 행만 보인다. 결제 3개(`billing_*`), `google_calendar_connections`, `webhook_events` 는 서버(service_role)만 접근한다.
- 원격 적용은 수동이다(SQL Editor 또는 `psql`). 개발 프로젝트 → 운영 프로젝트 순서([environments.md](environments.md#스키마-변경-반영-순서)).
- 타입 스냅샷은 `src/data/source/db.types.ts`. 마이그레이션과 같은 커밋에서 손으로 맞춘다.

## 테이블 지도

소유 컬럼은 `billing_payments` 를 빼고 모두 `auth.users(id)` 를 `on delete cascade` 로 참조한다(`profiles` 는 `supabase/bootstrap/0000_base.sql` 의 재구성 기준이고 운영 정의는 확인되지 않았다). 계정을 지우면(Edge Function `delete-account` 가 `auth.users` 행 삭제) 아래 행이 함께 지워진다. 결제·환불 기록만 `user_id` 를 비우고 남는다. "기본 4정책" 은 [RLS 규칙](#rls-규칙)의 `select own`·`insert own`·`update own`·`delete own` 이다.

| 테이블 | 만든 곳 (이후 변경) | 용도 | 주요 컬럼 | 소유 컬럼 | RLS · 접근 |
| --- | --- | --- | --- | --- | --- |
| `profiles` | 저장소 밖 → `supabase/bootstrap/0000_base.sql` 재구성 (`0009`, `0011`) | 프로필·기기 간 환경설정·결제 플랜 | `display_name`, `avatar_url`, `timezone`, `theme`, `preferences` jsonb, `plan` (`free`\|`pro`), `plan_updated_at`, `updated_at` | `id` (= `auth.users.id`) | `profiles_*_own` 4정책. `plan`·`plan_updated_at` 은 트리거로 보호(`0013`) |
| `sticky_notes` | `0003` (`0005` emoji) | 홈 스티커 메모 | `color` (`yellow`\|`pink`\|`blue`), `title`, `body`, `position`, `emoji`, `updated_at` | `user_id` | 기본 4정책 + 수량 트리거(`0015`) |
| `notes` | `0003` (`0005` folder·starred) | 메모 | `title`, `body`, `tags` text[], `pinned`, `folder`, `starred`, `updated_at` | `user_id` | 기본 4정책 |
| `checklist_items` | `0003` (`0008` completed_at) | 체크리스트 | `content`, `done`, `due_at`, `date`, `position`, `completed_at` (`updated_at` 없음) | `user_id` | 기본 4정책 |
| `daily_logs` | `0003` | 하루 기분·한 줄 기록 | `date`, `mood` (`happy`·`calm`·`sleepy`·`fire`·`tired`·`sad`), `one_line`. `unique (user_id, date)` | `user_id` | 기본 4정책 |
| `pinned_info` | `0003` | 고정 정보 카드 | `label`, `value`, `category`, `is_secret`, `position` | `user_id` | 기본 4정책 |
| `accounts` | `0004` | 계좌. 앱은 거래 조회의 `accounts(name)` join 에만 쓴다 | `name`, `type`, `balance`, `currency`, `archived` | `user_id` | 기본 4정책 |
| `categories` | `0004` | 수입·지출·구독 분류. 가입 때 21개 시드 | `name`, `kind` (`income`\|`expense`\|`subscription`), `color`, `icon`, `parent_id`, `position`. `unique (user_id, kind, name)` | `user_id` | 기본 4정책 |
| `transactions` | `0004` (`0005` description, `0014` counterparty) | 가계부 거래 | `kind` (`income`\|`expense`\|`transfer`), `amount` numeric(14,2), `occurred_at`, `description`, `memo`, `counterparty`, `category_id`, `account_id` | `user_id` | 기본 4정책 |
| `subscriptions` | `0004` | 정기 구독 | `name`, `amount`, `cycle` (`monthly`\|`yearly`\|`weekly`), `next_billing_at`, `active`, `category_id`, `account_id` | `user_id` | 기본 4정책 |
| `calendar_events` | `0004` (`0010` cat·place·alarm) | 일정 | `title`, `description`, `starts_at`, `ends_at`, `all_day`, `color`, `recurrence_rule`, `cat`, `place`, `alarm`(분) | `user_id` | 기본 4정책 |
| `webhook_events` | `0012` | **지금은 쓰지 않는다.** 예전 결제 webhook 의 멱등 키였고 읽고 쓰는 코드가 없다 | PK `(provider, event_id)`, `provider` (`lemonsqueezy`\|`toss`), `event_type`, `received_at` | 없음 | RLS 켜고 정책 없음 → service_role 전용 |
| `ledger_rules` | `0016` | 반복 거래(`in`·`out`)와 분류별 예산(`budget`) 규칙 | `kind`, `label`, `category`(분류 이름 text, FK 아님), `amount` bigint, `billing_day` 1~31, `next_month`(매월 1일) | `user_id` (기본값 `auth.uid()`) | revoke + 컬럼 단위 grant + `ledger_owner` 1정책 + 수량 트리거 |
| `category_rules` | `0017` | 상대방·거래명별 자동 분류 규칙 | `kind` (`in`\|`out`), `party`(소문자·공백 정리, 마스킹 문자 금지, 1~80자), `category`(분류 이름 text). `unique (user_id, kind, party)` | `user_id` (기본값 `auth.uid()`) | revoke + 컬럼 단위 grant(`insert(kind, party, category)`, `update(category)`) + `category_rules_owner` 1정책 + 수량 트리거 |
| `savings_goals` | `0018` | 저축 목표 | `name` 1~60자, `target`·`saved` bigint, `deadline` date | `user_id` (기본값 `auth.uid()`) | revoke + 컬럼 단위 grant(`insert`·`update` 는 `name, target, saved, deadline`) + `savings_goals_owner` 1정책 + 수량 트리거 |
| `note_shares` | `0025` | 메모 읽기 전용 공유. 행이 있으면 공유 중 | PK `note_id` → `notes`, `token`(DB 가 만드는 32자), `created_at` | `user_id` (기본값 `auth.uid()`) | revoke + select·delete·`insert(note_id)` grant + `note_shares_owner` 1정책(내 메모만) |
| `google_calendar_connections` | `0026` | 구글 캘린더 연결. 일정은 저장하지 않는다 | `refresh_token`(암호화), `broken`, `connected_at` | `user_id` (PK) | RLS 켜고 정책 없음 + revoke → service_role 전용 |
| `billing_subscriptions` | `0019` (`0022` plan_off_at, `0023` cancel_requested_at) | Pro 구독 상태. 사람마다 한 행 | `status`, `billing` (`month`\|`year`), `customer_key`, `billing_key`, `card_label`, `trial_used`, `current_period_end`, `next_charge_at`, `failed_count`, `pending_order_id`, `plan_off_at`, `cancel_requested_at` | `user_id` (PK) | RLS 켜고 정책 없음 + revoke → service_role 전용 |
| `billing_payments` | `0019` (`0020` 환불·영수증) | 청구 시도 기록 | PK `order_id`, `billing`, `amount`, `status` (`pending`\|`done`\|`failed`), `payment_key`, `period_end`, `refunded_amount`, `refund_applied_at`, `receipt_url` | `user_id` (탈퇴하면 `null`) | 위와 같음 |
| `billing_refunds` | `0020` | 결제 취소 기록 | PK `transaction_key`, `order_id` → `billing_payments`, `amount`, `reason`, `canceled_at` | 없음 | 위와 같음. `billing_record_refunds()` 로만 쓴다 |

전체 테이블을 용도별로 묶으면 이렇다.

```mermaid
flowchart LR
  SR["service_role<br/>(서버 전용)"] --> W["webhook_events<br/>지금은 쓰지 않음"]
  U["auth.users<br/>지우면 아래 행도 함께 삭제"]
  SR --> BP["결제 기록<br/>billing_payments · billing_refunds<br/>탈퇴해도 남음"]
  SR --> BS["billing_subscriptions<br/>구독 상태"]
  U --> BS
  U --> P["profiles<br/>이름 · 환경설정 · 플랜"]
  U --> H["홈·메모<br/>sticky_notes · notes · checklist_items<br/>daily_logs · pinned_info"]
  U --> L["가계부<br/>transactions · categories · accounts<br/>subscriptions"]
  U --> R["규칙·목표<br/>ledger_rules · category_rules<br/>savings_goals"]
  U --> E["일정<br/>calendar_events"]
```

사용자 기록 테이블 사이의 FK 는 단순하다. 결제 쪽은 `billing_refunds.order_id` → `billing_payments` 하나다.

```mermaid
flowchart LR
  C[("categories<br/>상위 분류는 parent_id")] -- "category_id" --> T["transactions"]
  C -- "category_id" --> S["subscriptions"]
  A[("accounts")] -- "account_id" --> T
  A -- "account_id" --> S
```

분류나 계좌를 지우면 거래와 구독은 남고 연결만 `null` 이 된다(`set null`). 상위 분류를 지울 때도 같다.

## 마이그레이션 목록

파일은 모두 `supabase/migrations/` 에 있다.

| 파일 | 내용 | 다시 실행 |
| --- | --- | --- |
| `0003_records.sql` | `sticky_notes`·`notes`·`checklist_items`·`daily_logs`·`pinned_info` 생성, RLS 4정책, `updated_at` 트리거 3개 | 불가 |
| `0004_finance_calendar.sql` | `accounts`·`categories`·`transactions`·`subscriptions`·`calendar_events` 생성, `handle_new_user()` v2(기본 분류 21개 시드) | 불가 |
| `0005_schema_alignment.sql` | `notes.folder`·`notes.starred`·`sticky_notes.emoji`·`transactions.description` 추가 | 불가 |
| `0006_rls_initplan_fix.sql` | 모든 정책을 같은 이름으로 다시 만들며 `auth.uid()` → `(select auth.uid())` (profiles 4개 + 테이블 10개) | 가능 |
| `0007_fk_indexes.sql` | FK 단독 인덱스 5개 (`categories.parent_id`, `subscriptions`·`transactions` 의 `account_id`·`category_id`) | 가능 |
| `0008_checklist_completed_at.sql` | `checklist_items.completed_at` 추가, 완료 항목은 `created_at` 으로 채움 | 가능 |
| `0009_profiles_preferences.sql` | `profiles.preferences` jsonb (기본 `{}`) | 가능 |
| `0010_calendar_event_details.sql` | `calendar_events.cat`·`place`·`alarm` 추가 | 가능 |
| `0011_profiles_plan.sql` | `profiles.plan` (기본 `free`, `profiles_plan_check`), `plan_updated_at` | 가능 |
| `0012_webhook_events.sql` | `webhook_events` 생성, RLS 켜고 정책 없음, `received_at` 인덱스 | 가능 |
| `0013_protect_profile_plan.sql` | `protect_profile_plan()` + `profiles_protect_plan` 트리거 | 가능 |
| `0014_transaction_counterparty.sql` | `transactions.counterparty` text 추가 | 가능 |
| `0015_sticky_plan_limits.sql` | `check_sticky_plan_limit()` + `sticky_notes_check_plan_limit` 트리거 | 가능 |
| `0016_ledger_rules.sql` | `ledger_rules` 생성·권한·정책, `check_ledger_quota()` + `ledger_limit` 트리거, RPC `post_due_ledger_rules()` | 불가 |
| `0017_category_rules.sql` | `category_rules` 생성·권한·정책, `check_category_rule_limit()` + `category_rule_limit` 트리거 | 불가 |
| `0018_savings_goals.sql` | `savings_goals` 생성·인덱스·권한·정책, `check_savings_limit()` + `savings_limit` 트리거 | 불가 |
| `0019_billing.sql` | `billing_subscriptions`·`billing_payments` 생성, 일반 사용자 권한 회수, `updated_at` 트리거 | 가능 |
| `0020_billing_refunds.sql` | `billing_refunds` 생성, `billing_payments` 에 환불·영수증 열, `billing_record_refunds()` | 가능 |
| `0021_ledger_rules_limit.sql` | `post_due_ledger_rules()` 교체. 무료 한도를 넘은 반복 거래가 달을 건너뛰지 않고 멈춘다 | 가능 |
| `0022_billing_plan_off.sql` | `billing_subscriptions.plan_off_at`. 아직 내리지 못한 플랜 표시 | 가능 |
| `0023_billing_cancel_request.sql` | `billing_subscriptions.cancel_requested_at`. 결제 결과를 기다리는 동안의 해지 예약과 그 제약 | 가능 |
| `0024_text_size_limits.sql` | 사용자가 쓰는 글자 열과 `profiles.preferences` 의 크기 상한(제약 35개) | 가능 |
| `0025_note_shares.sql` | `note_shares` 생성·권한·정책, `get_shared_note()` | 불가 |
| `0026_google_calendar.sql` | `google_calendar_connections` 생성·권한 | 불가 |
| `0027_profiles_no_delete.sql` | `profiles_delete_own` 정책과 삭제 권한 제거 | 가능 |

"불가" 파일은 `if not exists` 없이 객체를 만들어 두 번 실행하면 실패한다(bootstrap README 5절).

### 글자 크기 상한 (`0024`)

공개된 anon 키로 API 를 직접 부르면 화면의 입력 제한을 거치지 않는다. 한 행에 수십 MB 를 넣지 못하게 DB 에서 막는다.

| 열 | 상한 |
| --- | --- |
| 제목·이름·장소·분류 같은 한 줄 글 | 500자 |
| 할 일, 고정 정보 내용, 프로필 사진 주소 | 5,000자 |
| 거래 메모, 일정 메모, 스티커 | 10,000자 |
| 메모 본문 | 500,000자 |
| 메모 태그 | 200개, 합쳐서 10,000자 |
| `profiles.preferences` | 65,536바이트 |

- 제약 이름은 `<표>_<열>_size` 다. 앱(`src/data/source/save-error.ts`)이 이 이름으로 어느 칸인지 알아내므로 규칙을 지킨다.
- `not valid` 로 추가해 기존 행은 검사하지 않는다. 다만 한도를 넘는 기존 행은 다음에 **어느 열을 고치든** 막힌다. 적용하기 전에 파일 안의 읽기 전용 쿼리로 확인한다.
- 사용자가 쓰는 글자 열을 새로 만들면 상한도 함께 둔다. 빠뜨리면 `tests/db/text-size-limits.test.sql` 이 실패한다.

## 함수·트리거·RPC

| 함수 | 만든 곳 | 보안 | 하는 일 |
| --- | --- | --- | --- |
| `set_updated_at()` | 저장소 밖 (`0000` 재구성) | invoker, `search_path = public` | `new.updated_at = now()` |
| `handle_new_user()` | 저장소 밖 v1 → `0004` v2 | **definer**, `search_path = public` | 가입 시 `profiles` 1행(`display_name` = 메타데이터 또는 이메일 앞부분) + `categories` 21행(수입 3·지출 10·구독 8) |
| `protect_profile_plan()` | `0013` | invoker, `search_path = ''` | `current_user` 가 `authenticated`·`anon` 이면 insert 는 `plan='free'`, update 는 기존 값으로 **조용히 되돌린다**. service_role·DB 소유자는 통과 |
| `check_sticky_plan_limit()` | `0015` | invoker, `search_path = ''` | 사용자별 advisory lock 후 스티커 수가 무료 3 / Pro 12 를 넘으면 `23514` 오류 |
| `check_ledger_quota()` | `0016` | invoker, `search_path = ''` | 무료 사용자는 예산 3개, 반복 거래(`in`·`out` 합산) 3개까지. 넘으면 `23514` |
| `check_category_rule_limit()` | `0017` | invoker, `search_path = ''` | 무료 사용자는 자동 분류 5개까지. 넘으면 `23514` |
| `check_savings_limit()` | `0018` | invoker, `search_path = ''` | 무료 사용자는 저축 목표 1개까지. 넘으면 `23514` |
| `post_due_ledger_rules()` | `0016` → `0021` | invoker, `search_path = ''` | **RPC.** 아래 참고 |
| `billing_record_refunds(text, jsonb)` | `0020` | invoker, `search_path = ''` | **RPC, service_role 전용.** 취소를 `transaction_key` 로 한 번만 기록하고 `billing_payments` 의 환불 합계를 다시 계산한다 |
| `get_shared_note(text)` | `0025` | **definer**, `search_path = ''` | **RPC, `anon` 도 실행.** 공유 주소가 맞는 메모 하나의 제목·본문·수정일만 돌려준다. 돌려주는 열을 늘리면 누구에게나 보인다 |

| 트리거 | 테이블 | 시점 | 함수 |
| --- | --- | --- | --- |
| 가입 트리거 (재구성 이름 `on_auth_user_created`) | `auth.users` | after insert | `handle_new_user()` |
| `trg_profiles_updated` (재구성), `trg_sticky_notes_updated`, `trg_notes_updated`, `trg_daily_logs_updated` | 각 테이블 | before update | `set_updated_at()` |
| `billing_subscriptions_updated_at`, `billing_payments_updated_at` | 결제 테이블 | before update | `set_updated_at()` |
| `profiles_protect_plan` | `profiles` | before insert or update | `protect_profile_plan()` |
| `sticky_notes_check_plan_limit` | `sticky_notes` | after insert | `check_sticky_plan_limit()` |
| `ledger_limit` | `ledger_rules` | after insert | `check_ledger_quota()` |
| `category_rule_limit` | `category_rules` | after insert | `check_category_rule_limit()` |
| `savings_limit` | `savings_goals` | after insert | `check_savings_limit()` |

알아 둘 점:

- **가입 트리거는 정확히 하나여야 한다.** `handle_new_user()` 를 부르는 트리거가 둘이면 `profiles` insert 가 두 번 돌아 PK 에 걸리고 모든 가입이 실패한다. 운영 트리거 이름은 확인할 수 없어 `supabase/checks/release.sql` 은 이름이 아니라 부르는 함수로 센다.
- `handle_new_user()` 가 definer 라 `protect_profile_plan()` 을 통과한다. 새 프로필은 컬럼 기본값으로 `plan='free'` 다.
- `plan`·`plan_updated_at` 은 결제 서버 코드만 바꾼다(`src/lib/payments/plan-sync.ts` 가 service role 로 update). 클라가 이 컬럼을 보내도 오류 없이 무시된다.
- 수량 트리거는 **after insert** 라 `upsert` 로 기존 행을 고칠 때는 돌지 않는다. 한도를 바꾸면 클라 상수도 함께 고친다: 스티커 `src/data/plan/sticky-limit.ts` 의 `STICKY_LIMIT`, 거래 규칙 `src/lib/ledger-rules.ts` 의 `FREE_RULES`, 자동 분류 `src/lib/ledger-automation.ts` 의 `FREE_CATEGORIES`, 저축 목표 `src/lib/savings.ts` 의 `FREE_GOALS`.

### `post_due_ledger_rules()`

`src/data/LedgerProvider.tsx` 가 규칙을 바꾼 뒤, 그리고 날짜·데이터 소스·플랜이 바뀔 때 `supabase.rpc("post_due_ledger_rules", {})` 로 부른다.

```mermaid
flowchart TD
  A["반복 규칙을 만든 순서대로 하나씩"] --> C{{"Pro 이거나<br/>앞의 3개 규칙인가?"}}
  C -- "아니오" --> P["next_month 를 그대로 두고<br/>다음 규칙 (멈춤)"]
  C -- "예" --> B{{"next_month 의 결제일이<br/>오늘까지 지났나?"}}
  B -- "아니오" --> Z["next_month 저장 후 다음 규칙"]
  B -- "예" --> D{{"같은 날·종류·금액·이름의<br/>거래가 이미 있나?"}}
  D -- "있음" --> M["next_month 를 한 달 넘김"]
  D -- "없음" --> I["거래 추가"]
  I --> M
  M --> B
```

- 호출자(`auth.uid()`)의 반복 규칙(`kind <> 'budget'`)을 생성 순으로 돌며, `next_month` 부터 오늘(Asia/Seoul)까지 지난 결제일마다 거래를 만든다. 결제일은 `billing_day` 와 그 달 말일 중 작은 쪽이다.
- 같은 날 같은 종류·금액·설명(대소문자와 앞뒤 공백 무시)의 거래가 이미 있으면 만들지 않는다. 없는 분류는 `categories` 에 만든다.
- 처리한 달은 `next_month` 로 넘긴다. 나중에 삭제한 거래를 다시 만들지 않는 이유가 이것이다.
- 무료 사용자는 앞의 3개 규칙만 거래를 만든다(예산은 세지 않는다). 4번째부터는 멈춰 두고, 다시 Pro 가 되거나 앞 규칙을 지워 3개 안에 들면 **밀린 달을 한꺼번에 기록한다**(`0021`). `0021` 을 적용하기 전에 이미 건너뛴 달은 되살리지 않는다.
- 만든 거래를 jsonb 배열(`id`, `date`, `type`, `label`, `cat`, `amount` …)로 돌려준다.
- `execute` 는 `public`·`anon` 에서 회수하고 `authenticated` 에만 준다.

## RLS 규칙

```mermaid
flowchart LR
  B["브라우저<br/>로그인 사용자"] --> R{{"RLS<br/>내 user_id 인가?"}}
  R -- "예" --> T[("내 행만<br/>읽기·쓰기")]
  R -- "아니오" --> X["행이 보이지 않음"]
  S["결제 서버<br/>service_role"] -- "RLS 우회" --> P[("profiles.plan<br/>billing_* 테이블")]
```

| 패턴 | 쓰는 테이블 | 형태 |
| --- | --- | --- |
| 기본 4정책 | `0003`·`0004` 의 10개 | `"select own"`·`"insert own"`·`"update own"`·`"delete own"`, 식은 `(select auth.uid()) = user_id`. `to` 절 없음 |
| profiles 3정책 (삭제 없음, `0027`) | `profiles` | `profiles_select_own` 등, 식은 `(select auth.uid()) = id` |
| 정책 없음 | `google_calendar_connections`, `billing_subscriptions`, `billing_payments`, `billing_refunds`, `webhook_events` | RLS 만 켠다. 일반 사용자는 전부 막히고 RLS 를 우회하는 service_role 만 접근한다. 결제 테이블은 `revoke all from anon, authenticated` 도 한다 |
| revoke + grant | `ledger_rules` | `revoke all from anon, authenticated` 후 `authenticated` 에 select·delete, `insert(kind, label, category, amount, billing_day, next_month)`, `update(amount, next_month)` 만 준다. 정책 `ledger_owner` 하나(`for all to authenticated`) |

규칙:

- 정책 식은 항상 `(select auth.uid())` 로 감싼다. 그냥 `auth.uid()` 는 행마다 다시 평가돼 Supabase advisor `auth_rls_initplan` 경고가 난다(`0006` 이 전부 고친 이유).
- 새 함수는 `set search_path = ''` 와 security invoker 를 기본으로 하고, 테이블 이름은 `public.` 으로 적는다(`0013`·`0015`~`0018`, `0020`, `0021`). definer 는 `handle_new_user()`·`get_shared_note()` 처럼 꼭 필요할 때만 쓴다.
- service_role 전용 테이블은 RLS 를 켜고 정책을 만들지 않는다. 서버 코드는 `src/lib/supabase/admin.ts` 의 `getAdminClient()` 로만 접근한다.
- 사용자 테이블 중 `0016`~`0018`, `0025` 만 grant 를 직접 적는다. 나머지와 결제 테이블의 service_role 권한은 public 스키마의 Supabase 기본 권한에 기댄다(bootstrap README 8절).
- 클라가 소유자나 서버 관리 컬럼을 바꾸지 못하게 해야 하면 `ledger_rules` 방식(`user_id default auth.uid()` + 컬럼 단위 grant)을 참고한다(`category_rules`·`savings_goals` 도 같은 방식). 이 경우 클라는 `user_id` 를 보내지 않는다.

## 앱이 행을 다루는 방법

```mermaid
flowchart LR
  T[("Supabase 테이블")] -- "select" --> A["toDomain"] --> S["store"] --> H["useXxx 훅"] --> C["화면"]
  C -- "upsert" --> B["toRow"] --> T
```

| 파일 | 역할 |
| --- | --- |
| `src/lib/supabase/index.ts` | 데이터 레이어가 쓰는 브라우저 클라이언트 `supabase`. env 가 없으면 `null` |
| `src/lib/supabase/client.ts` · `src/lib/supabase/server.ts` | 플랜 조회 등 클라 컴포넌트용 / RSC·Route Handler 용 (`@supabase/ssr`, 쿠키 세션) |
| `src/lib/supabase/admin.ts` | service role 클라이언트. 결제 전용, `server-only` |
| `src/data/source/index.ts` | env·모드에 따라 mock 또는 Supabase 소스를 고르고 초기화한다 |
| `src/data/source/supabase.ts` | `createSupabaseSource()`. 테이블별 repository (`init` / `upsert` / `remove`) |
| `src/data/source/mappers/*.ts` | 테이블별 `toDomain(row)` / `toRow(input, userId)`. `transactions`·`subscriptions` 의 `toRow` 는 `userId` 대신 `categoryId` 등이 든 컨텍스트 객체를 받는다 |
| `src/data/source/mappers/categories.ts` | 분류 이름 → `category_id` 변환. 사용자 분류를 한 번 캐시하고 없는 이름은 insert |
| `src/data/source/read-all.ts` | 1000행씩 끝까지 읽는다. 읽는 중 건수가 바뀌면 오류 |
| `src/data/source/mock.ts` | Supabase 없이 쓰는 메모리 소스(`pnpm dev:demo`, 키 없는 `pnpm dev`) |
| `src/data/source/db.types.ts` | `Database` 타입과 `Tables<>` / `TablesInsert<>` / `TablesUpdate<>` |

- `notes`·`sticky_notes`·`checklist_items`·`pinned_info`·`calendar_events` 는 공용 `makeRepo()` 를 쓴다. `transactions`·`subscriptions` 는 분류 FK 를 풀어야 해서 따로 구현했다. `daily_logs` 는 도메인 id 가 날짜라 `onConflict: "user_id,date"` 로 upsert 한다.
- DataSource 를 거치지 않는 테이블: `profiles`(클라 `src/data/source/preferences-remote.ts`, `src/data/plan/useUserPlan.ts`, `src/data/auth.ts` / 서버 `src/lib/billing/server.ts`, `src/lib/payments/plan-sync.ts`), `ledger_rules`와 RPC(`src/data/LedgerProvider.tsx`), `category_rules`(`src/data/useCategoryRules.ts`), `savings_goals`(`src/data/useSavingsGoals.ts`), 결제 테이블(`src/lib/billing/store.ts`, `src/lib/billing/history-store.ts`). 규칙·목표 계열은 데모 모드에서 Supabase 대신 메모리(`WeakMap`)에 둔다.
- 새 행은 `id` 를 보내지 않는다. 테이블 기본값 `gen_random_uuid()` 가 정한다. 매퍼는 문자열 id 일 때만 `id` 를 싣는다. 예외로 거래 가져오기(`importMany`)는 되돌리기를 위해 클라가 만든 UUID 를 그대로 insert 한다(`src/data/source/transaction-import.ts`).
- `src/data/source/db.types.ts` 의 `ledger_rules` 항목은 `src/lib/ledger-rules.ts` 의 `LedgerRule`·`RuleInput` 으로 손으로 쓴 것이다. 결제 테이블도 코드가 쓰는 열만 손으로 적었다. `supabase gen types` 로 다시 만들면 이 부분이 생성 결과로 바뀌니 비교해서 되살린다.
- 필드 단위 대응과 저장되지 않는 필드는 [docs/schema-alignment.md](../schema-alignment.md).

## 마이그레이션 추가하기

```mermaid
flowchart TD
  A["다음 번호의 SQL 파일<br/>RLS 정책 포함"] --> B["같은 커밋에서<br/>db.types.ts · 매퍼 · release.sql 수정"]
  B --> C["개발 DB 적용 + release.sql"]
  C --> D["develop 병합 · 확인"]
  D --> E["운영 DB 적용 + release.sql"]
  E --> F["main 병합"]
```

1. **새 번호 파일**을 만든다: `supabase/migrations/<다음 번호>_<내용>.sql`. 이미 적용한 파일은 고치지 않는다.
2. 작성 규칙
   - 트리거·RPC·제약이 있으면 `tests/db/` 에 SQL 테스트를 넣고 `pnpm test:db` 로 돌린다([테스트](testing.md#2-db-테스트-pnpm-testdb)).
   - 소유 컬럼은 `user_id uuid not null references auth.users(id) on delete cascade` + `user_id` 로 시작하는 인덱스.
   - `enable row level security` 와 `(select auth.uid())` 정책을 같은 파일에 넣는다.
   - 함수는 `security invoker`, `set search_path = ''`.
   - 가능하면 `if not exists` / `create or replace` / `drop ... if exists` 로 다시 실행해도 되게 쓴다.
3. **같은 커밋에서** 함께 고친다.
   - `src/data/source/db.types.ts` (Row / Insert / Update, RPC 면 `Functions`)
   - 해당 매퍼와 `src/data/source/mock.ts`, 쓰는 화면
   - 새 테이블·트리거·권한이면 `supabase/checks/release.sql` 의 기대 목록·조건과 [supabase/checks/README.md](../../supabase/checks/README.md) 의 결과 행 수
   - [docs/schema-alignment.md](../schema-alignment.md) 의 매핑표
4. **배포 순서가 어긋나도 깨지지 않게** 쓴다. 운영 DB 가 앱보다 먼저 바뀌는 것이 원칙이지만, 기존 코드도 옛 스키마를 견딘다. 예: `src/data/source/supabase.ts` 의 `hasCounterpartyColumn`(0014 이전 DB 에 빈 `counterparty` 를 보내지 않음).
   - 결제 코드는 예외다. `plan_off_at`(0022)·`cancel_requested_at`(0023)이 없으면 결제가 실패하므로 DB 를 반드시 먼저 적용한다.
5. 개발 Supabase 에 적용 → `supabase/checks/release.sql` 로 모든 행이 `expected structure` 인지 확인 → `develop` 병합 → 운영 적용 → `release.sql` → `main` 병합. 자세한 순서는 [environments.md](environments.md#스키마-변경-반영-순서).
6. `supabase db push` 는 쓰지 않는다. 개발 프로젝트에 CLI 마이그레이션 이력이 없어 `0003` 부터 다시 적용하려다 실패할 수 있다(bootstrap README 9절).

## 새 Supabase 프로젝트 만들기

`supabase/bootstrap/0000_base.sql` → `supabase/migrations/` 의 모든 파일을 파일명 순서대로 → `supabase/checks/release.sql` → Edge Function `delete-account` 배포 순서다. 가입자가 없는 새 프로젝트에서만 한다. 절차 전체는 [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md), 앱 연결 후 수동 확인은 [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md).

## 운영 메모

- 결제 테이블의 열이 모두 있는지는 `supabase/checks/release.sql` 과 [결제](billing.md#배포-순서)의 쿼리로 확인한다.
- `profiles.plan_updated_at` 에는 플랜이 바뀐 일의 발생 시각을 넣는다(`setUserPlan()` 의 워터마크). `0011` 의 컬럼 주석("처리 시각")은 낡았다고 `src/data/plan/types.ts` 가 적고 있다.
- Storage·Realtime·확장은 쓰지 않는다(bootstrap README 8절).

## 관련 문서

- [billing.md](billing.md) — 결제 테이블을 쓰는 흐름
- [environments.md](environments.md) — 환경별 Supabase 프로젝트와 반영 순서
- [architecture.md](architecture.md) — 데이터 레이어 전체 구조
- [features.md](features.md) — 기능별 화면과 데이터
- [runbook.md](runbook.md) — 운영 장애 대응
- [testing.md](testing.md) — 테스트
- [docs/schema-alignment.md](../schema-alignment.md) — 도메인 타입 ↔ 컬럼 매핑
- [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md) — 새 프로젝트 스키마 구축
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 구조 점검
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — Supabase 수동 검증
