# 도메인 타입 ↔ Supabase 컬럼

화면이 쓰는 타입의 필드가 어느 컬럼에 저장되고 어디서 바뀌는지 찾는 표다. 마이그레이션이나 `src/data/source/mappers/` 를 바꾸면 함께 고친다. 테이블 정의는 [개발 위키 DB](wiki/database.md)에 있다.

## 변환 경로

```mermaid
flowchart LR
  C["화면"] -- "upsert" --> R["toRow"] --> T[("테이블")]
  T -- "select" --> D["toDomain"] --> S["저장소"] --> C
```

| 도메인 타입 | 테이블 | 매퍼 (`src/data/source/mappers/`) | 불러오는 순서 |
| --- | --- | --- | --- |
| `Txn` | `transactions` | `transactions.ts` | `occurred_at` 최신순 |
| `CalendarEvent` | `calendar_events` | `events.ts` | `starts_at` 오름차순 |
| `MemoDoc` | `notes` | `memos.ts` | `created_at` 최신순 |
| `StickyNote` | `sticky_notes` | `sticky-notes.ts` | `created_at` 오름차순 |
| `ChecklistTask` | `checklist_items` | `checklist.ts` | `position` 오름차순 |
| `Subscription` | `subscriptions` | `subscriptions.ts` | `id` |
| `DailyLog` | `daily_logs` | `daily-log.ts` | `date` 최신순 |
| `PinnedInfo` | `pinned_info` | `pinned-info.ts` | `position` 오름차순 |
| `Tweaks` | `profiles.preferences` | 없음. `src/data/preferences.ts` | — |
| `UserPlan` | `profiles.plan`, `plan_updated_at` | `parsePlanRow` (`src/data/plan/types.ts`) | — |
| `LedgerRule` | `ledger_rules` | 없음. `src/data/LedgerProvider.tsx` | `created_at`, `id` |
| `CategoryRule` | `category_rules` | 없음. `src/data/useCategoryRules.ts` | `created_at`, `id` |
| `SavingsGoal` | `savings_goals` | 없음. `src/data/useSavingsGoals.ts` | `created_at`, `id` |
| `SharedMemo` | `note_shares` + `notes` | `get_shared_note()` → `src/lib/shared-memo.ts` (서버) | — |
| `BillingSubscription`, `StoredPayment` | `billing_subscriptions`, `billing_payments` | `src/lib/billing/store.ts` (서버) | — |

타입은 `src/types.ts` 와 각 도메인 파일에 있다. 순서가 같은 행은 `id` 로 순서를 고정한다. 데모 모드는 매퍼를 거치지 않으므로 아래에서 "저장 안 함" 인 필드도 새로고침 전까지 남아 있다.

## 공통 규칙

| 항목 | 동작 |
| --- | --- |
| `id` | 문자열(UUID)일 때만 보낸다. 새 행은 DB 가 정한다. 예외: 거래 가져오기는 되돌리기를 위해 화면이 UUID 를 만든다 |
| `DailyLog.id` | 날짜(`YYYY-MM-DD`)다. DB 의 uuid 는 쓰지 않고 `(user_id, date)` 로 덮어쓴다 |
| `user_id` | 매퍼가 로그인한 사용자로 채운다. `ledger_rules`·`category_rules`·`savings_goals` 는 보내지 않고 DB 기본값 `auth.uid()` 를 쓴다 |
| 보내지 않은 컬럼 | 새 행이면 DB 기본값, 고칠 때는 기존 값이 남는다. 매퍼가 `null` 로 채우는 컬럼은 저장할 때마다 덮어쓴다 |
| 시각 | 기기 시간대로 입력받아 UTC 로 저장하고, 읽을 때 다시 기기 시간대로 바꾼다. 문자열을 잘라 쓰면 9시간 어긋난다 |
| 삭제 | 바로 지운다. 휴지통용 컬럼은 없다 |
| 분류 | 이름으로 `categories.id` 를 찾고 없으면 만든다. 다른 탭이 먼저 만들었으면 그 행을 쓴다(`mappers/categories.ts`) |

## 필드 대응

이름과 값이 그대로인 필드는 묶어 적었다.

### `Txn` ↔ `transactions`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `date` + `time` | `occurred_at` | 시간이 없으면 00:00. 읽을 때는 항상 시각이 채워진다 |
| `type` | `kind` | `in` ↔ `income`, `out` → `expense`. `transfer` 는 쓰지 않고 읽을 때 `out` 으로 본다 |
| `amount` | `amount` | DB 는 양수, 화면은 지출이 음수 |
| `label` | `description` | |
| `counterparty` | `counterparty` | 앞뒤 공백을 지운다. 빈 값은 컬럼이 있는 것을 확인한 뒤에만 `null` 로 보낸다(`0014` 이전 DB 대비) |
| `note`, `memo` | `memo` | 한 컬럼이다. 둘 다 있으면 `memo` 를 저장한다 |
| `cat` | `category_id` | 분류 이름 |
| `pay` | `account_id` | 읽기만 한다. 저장할 때는 기존 연결을 건드리지 않는다 |
| `icon`, `payday` | 저장 안 함 | `inferIcon`, `inferPayday` 로 계산한다 |

### `CalendarEvent` ↔ `calendar_events`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `title`, `cat`, `color`, `place` | 같은 이름 | |
| `date` + `startTime` | `starts_at` | 종일이거나 시간이 없으면 00:00. 종일이 아닌데 00:00 이고 종료가 없으면 "시간 없음" 으로 읽는다 |
| `endTime` | `ends_at` | 같은 날짜 기준. 종일이거나 없으면 `null` |
| `allDay` | `all_day` | |
| `memo` | `description` | |
| `alarm` | `alarm` | 분. 0 이하나 숫자가 아니면 `null` |
| `repeat` | `recurrence_rule` | `매일`·`매주`·`매월` 문자열 그대로. 없음은 `null`. 펼치는 일은 `src/lib/event-occurrences.ts` 가 한다 |

### `MemoDoc` ↔ `notes`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `title`, `body`, `tags`, `starred`, `pinned` | 같은 이름 | 본문은 HTML(새 메모) 또는 마크다운(옛 메모) |
| `folder` | `folder` | `all` ↔ `null`. 즐겨찾기와 휴지통은 저장하지 않는 가상 폴더다 |
| `updated` | `updated_at` | 읽기만 한다. DB 트리거가 갱신한다 |
| `word`, `excerpt` | 저장 안 함 | 매퍼가 `word` 를 0 으로 채운다. 발췌는 `memoExcerpt` 가 본문에서 만든다 |

### `StickyNote` ↔ `sticky_notes`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `color`, `emoji` | 같은 이름 | 색은 yellow·pink·blue |
| `title`, `text` | `title`, `body` | 한글 자모가 나뉘지 않게 NFC 로 합친다. 빈 값은 `null` |
| `date` | `updated_at` | 읽기만 한다 |
| `author` | 저장 안 함 | 화면에는 "나" |

크기는 이 테이블이 아니라 `profiles.preferences.stickySizes` 에 둔다.

### `ChecklistTask` ↔ `checklist_items`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `text` | `content` | |
| `done` | `done` | |
| `completedAt` | `completed_at` | 완료를 풀면 `null` |
| `time` | `due_at` | 읽기만 한다. 쓰는 화면이 없어 늘 비어 있다 |

### `Subscription` ↔ `subscriptions`

앱 이용료가 아니라 사용자가 기록하는 정기구독이다. Pro 결제는 `billing_*` 테이블을 쓴다.

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `name` | `name` | |
| `price` | `amount` | |
| `cycle` | `cycle` | `월` ↔ `monthly`, `년` ↔ `yearly`. `weekly` 는 `월` 로 읽는다 |
| `day`, `next` | `next_billing_at` | 윤년인 2000년을 기준으로 월·일만 담는다. 월간 `2000-01-DD`, 연간 `2000-MM-DD`. 실제 결제일은 `src/lib/subscription-billing.ts` 가 계산하므로 오늘 날짜와 직접 비교하지 않는다 |
| `status` | `active` | `active` ↔ `true` |
| `cat` | `category_id` | 분류 이름. 없으면 "기타" |
| `color` | 저장 안 함 | 분류의 색, 없으면 `subscriptionColor` |
| `started` | `created_at` | 읽기만 한다. `YYYY.MM` |
| `initial` | 저장 안 함 | 이름의 첫 글자 |

### `DailyLog` ↔ `daily_logs`, `PinnedInfo` ↔ `pinned_info`

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `mood` | `mood` | 여섯 값. 비어 있으면 `calm` |
| `oneLine` | `one_line` | |
| `updatedAt` | `updated_at` | 읽기만 한다 |
| `label`, `value`, `category`, `position` | 같은 이름 | 고정 정보. 화면은 `value` 한 줄만 쓰고 저장할 때 `label` 을 비운다 |
| `isSecret` | `is_secret` | 화면이 쓰지 않는다. `value` 는 평문이다 |

### 환경설정과 플랜

| 필드 | 컬럼 | 변환 |
| --- | --- | --- |
| `Tweaks` | `profiles.preferences` | 바꾼 뒤 0.6초에 서버 값을 읽어, 이 기기에서 바꾼 항목만 합쳐 저장한다. 서버를 읽지 못하면 쓰지 않는다. `authed`·`forceMobile`·`authPreview` 는 기기에만 둔다 |
| `UserPlan.tier` | `profiles.plan` | 모르는 값은 `free`. 결제 화면은 추정하지 않고 오류로 본다(`requirePlanRow`) |
| `UserPlan.updatedAt` | `profiles.plan_updated_at` | 지금 플랜을 만든 일이 일어난 시각 |
| 표시 이름 | `profiles.display_name` | 쓰기만 한다. 화면은 Auth 의 사용자 정보에서 읽는다 |

`profiles` 의 `avatar_url`·`timezone`·`theme` 는 앱이 읽지도 쓰지도 않는다.

## 알아 둘 불일치

| 내용 | 영향 |
| --- | --- |
| 체크리스트와 고정 정보의 `position` 을 화면이 보내지 않아 모두 0 이다 | 새로고침하면 만든 순서가 아니라 `id` 순서로 놓인다 |
| `subscriptions.cycle` 의 `weekly` | 저장하면 `monthly` 로 바뀐다. 앱은 `weekly` 를 만들지 않는다 |
| `Txn.pay` 를 저장할 방법이 없다 | 결제수단은 늘 비어 있다. 화면에서도 입력받거나 보여 주지 않는다 |
