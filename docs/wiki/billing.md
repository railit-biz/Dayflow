# 결제

[← 위키 홈](README.md)

Pro 구독을 토스페이먼츠 자동결제로 청구하는 방법을 그림으로 설명한다. 결제 코드를 고치거나, 환불하거나, 결제를 운영에 여는 날 읽는다. 결제사를 바꾸려면 [포트원으로 바꾸기](#포트원으로-바꾸기)를 본다. 나머지 절은 토스 기준이다. 오류 응답을 만났을 때는 [운영 대응](runbook.md#결제플랜)부터 본다.

## 한눈에

토스는 정기 청구를 예약해 주지 않는다. 우리 서버가 하루 한 번 청구할 구독을 찾아 직접 청구한다.

```mermaid
flowchart LR
  U["설정 · 모바일 프로필"] --> API["/api/billing/*<br/>가입 · 카드 변경 · 해지"]
  CR["Vercel Cron<br/>매일 10시"] --> JOB["/api/cron/billing<br/>청구 작업"]
  T["토스 웹훅<br/>취소 알림"] --> WH["/api/webhooks/toss"]
  OP["운영자<br/>pnpm billing:refund"] --> RE
  API --> S["service.ts"]
  JOB --> S
  WH --> RE["reconcile.ts<br/>취소 반영"]
  S --> RE
  S --> DB[("billing_* 테이블<br/>profiles.plan")]
  RE --> DB
```

| 값 | 지금 | 정하는 곳 |
| --- | --- | --- |
| 가격 | 월 3,900원, 연 39,000원 | `src/lib/payments/pricing.ts` 의 `PRO_PRICE`. **화면 표시와 실제 청구가 같은 값을 쓴다** |
| 무료 체험 | 7일, 계정마다 한 번 | 같은 파일의 `TRIAL_DAYS`, DB `trial_used` |
| 만료까지 연속 실패 | 3번 | `src/lib/billing/cycle.ts` 의 `MAX_CHARGE_FAILURES` |
| 실패 뒤 다시 청구 | 20시간 뒤부터(실제로는 다음 날 청구 작업) | 같은 파일의 `RETRY_DELAY_MS` |
| 결제 없이 Pro 를 유지하는 상한(유예) | 결제일 뒤 4일 | 같은 파일의 `GRACE_MS` |

## 구독 상태

`billing_subscriptions.status` 의 값이다. 상태 계산은 모두 `src/lib/billing/cycle.ts` 에 있다.

```mermaid
stateDiagram-v2
  state "none: 카드 없음" as N
  state "trialing: 체험 중" as T
  state "active: 구독 중" as A
  state "past_due: 결제 밀림" as P
  state "canceled: 해지, 기간 남음" as C
  state "expired: 끝남" as E
  [*] --> N
  N --> T: 카드 등록
  T --> A: 첫 청구 성공
  A --> A: 정기 청구 성공
  T --> P: 카드 거절
  A --> P: 카드 거절
  P --> A: 다시 청구해 성공
  P --> E: 3번째 거절, 해지, 유예 지남
  T --> C: 해지
  A --> C: 해지
  C --> A: 기간 안에 카드 다시 등록
  C --> E: 기간 끝
  A --> E: 전액 환불
  E --> A: 재가입, 바로 청구
```

- `trialing`·`active`·`past_due`·`canceled` 동안 Pro 다. 결제가 밀려도 유예(4일)까지는 Pro 를 유지하고, `trialing`·`active` 도 유예가 지나도록 결제되지 않으면 끝난다([유예가 지나면](#유예가-지나면)).
- 전액 환불은 `past_due`·`canceled` 에서도 바로 `expired` 로 간다.
- 결제일은 한국 날짜로 센다. 없는 날은 그 달 말일로 맞춘다(1월 31일 → 2월 28일). 밀린 청구가 늦게 성공해도 원래 결제일을 지킨다.
- 구독 상태와 실제 기능 잠금은 다른 값이다. 앱은 `profiles.plan` 만 본다. `GET /api/billing` 은 Pro 여야 하는데 `free` 인 계정을 발견하면 `pro` 로 채운다.

## 가입

```mermaid
sequenceDiagram
  actor U as 사용자
  participant A as 화면
  participant S as 서버
  participant T as 토스
  U->>A: 월간·연간 선택
  A->>S: POST /api/billing/prepare
  S-->>A: 고객 키, 체험 여부, 돌아올 주소(ticket)
  A->>T: 카드 등록창
  T-->>S: GET /api/billing/confirm (authKey, ticket)
  S->>S: 등록을 시작한 때의 구독과 같은지 확인
  S->>T: authKey 를 빌링키로 교환
  S->>S: 카드 저장
  alt 체험을 쓴 적 없음
    S->>S: 7일 체험 시작
  else 해지했지만 기간이 남음
    S->>S: 남은 기간 끝에 청구
  else 체험을 이미 씀
    S->>T: 지금 청구
  end
  S-->>U: 결과를 주소에 붙여 이동
```

| 돌아오는 주소 | 뜻 |
| --- | --- |
| `/dashboard?upgraded=1` | 성공. `UpgradeReturnWatcher` 가 플랜을 다시 읽는다 |
| `/dashboard?billing=pending` | 청구 결과를 모른다. Pro 를 열지 않고 청구 작업이 확인한다 |
| `/dashboard?billing=failed&code=…` | 실패. 문구는 `src/lib/billing/messages.ts` 의 `failureMessage` |

- 화면에 보여 준 조건(체험·즉시 결제·재개)과 서버가 계산한 조건이 다르면 카드 등록창을 열지 않는다(`src/lib/payments/useCheckout.ts`).
- 돌아올 주소의 `ticket` 은 등록을 시작한 때의 구독 행(`updated_at`)을 가리킨다. 그사이 등록이 끝났거나 해지했으면 카드를 발급하지 않고 `REGISTRATION_CLOSED` 로 끝낸다. 토스는 같은 `authKey` 에 앞서 준 빌링키를 다시 주므로, 이 확인이 없으면 해지한 뒤 주소를 다시 열 때 구독이 되살아난다. 응답을 잃은 가입은 같은 주소를 다시 열어 이어서 마칠 수 있다.
- 카드번호는 토스만 받는다. 우리는 빌링키와 "카드사 + 끝번호" 문구만 저장하고, 빌링키는 화면에 보내지 않는다.

## 청구 작업

`vercel.json` 이 매일 01:00 UTC(한국 10시)에 `GET /api/cron/billing` 을 부른다. `CRON_SECRET` 이 맞아야 실행된다.

```mermaid
flowchart TD
  A["해지 기간이 끝난 구독 만료<br/>못 내린 플랜 내리기"] --> A2["반영하지 못한<br/>전액 환불 마무리"]
  A2 --> B["청구할 구독 읽기<br/>한 번에 100건"]
  B --> R{{"지난 결제가<br/>환불됐나?"}}
  R -- "전액 환불" --> R1["청구하지 않고<br/>구독 종료"]
  R -- "확인 못 함" --> R2["청구를 미룸"]
  R -- "아니오" --> C["주문번호로 선점<br/>pending_order_id"]
  C --> D["청구 기록 남기기<br/>billing_payments"]
  D --> E["토스에 승인 요청<br/>멱등키 = 주문번호"]
  E --> F{{"결과는?"}}
  F -- "승인" --> G["기간 연장, Pro 유지"]
  F -- "카드 거절" --> H["past_due<br/>3번째면 expired"]
  F -- "일시적 거절" --> I["선점을 풀고<br/>다음 실행에서 새 주문으로"]
  F -- "우리 키·계약 문제" --> J["선점을 풀고<br/>이번 작업을 멈춤"]
  F -- "모름" --> K["선점을 그대로 두고<br/>다음 실행이 확인"]
```

**두 번 청구하지 않는 장치**

1. `pending_order_id` 가 비어 있고 상태·카드·청구 시각이 읽었을 때와 같을 때만 선점한다. 두 작업이 겹쳐도 하나만 성공한다.
2. 주문번호를 토스 멱등키로 쓴다. 같은 주문을 다시 보내도 토스가 첫 응답을 돌려준다.
3. 청구 기록을 남기지 못하면 토스에 보내지 않는다. 승인 기록을 남기지 못하면 구독에 반영하지 않고 주문을 붙잡아 둔다.

- 지난 결제 조회는 새 청구 전에만 한다. 이미 보낸 주문(`pending_order_id`)은 결과부터 확인한다. 웹훅을 놓쳤어도 환불한 사람을 다시 청구하지 않으려는 것이다(`checkLastPayment`). 기간이 끝난 뒤에 환불한 결제는 지난 결제로 보고 청구를 이어 간다.
- 시작한 지 30초가 지나면 새 청구를 시작하지 않고 다음 실행으로 넘긴다(`CRON_BUDGET_MS`).
- 거절 코드 분류는 `src/lib/billing/toss.ts` 의 `classifyRejection`. 목록에 없는 코드는 카드 거절로 본다.

### 유예가 지나면

일시적 거절이나 "모름"이 되풀이되면 실패 횟수가 늘지 않아 끝나지 않는다. 그래서 청구해 본 뒤에 유예(결제일 뒤 4일)를 따진다(`service.ts` 의 `endGrace`).

```mermaid
flowchart TD
  A["이번에도 결제되지 않음"] --> B{{"결제일 뒤<br/>4일이 지났나?"}}
  B -- "아니오" --> C["Pro 유지<br/>다음 날 다시"]
  B -- "예" --> D{{"결과를 모르거나, 환불 확인이<br/>안 돼 청구해 보지 못했나?"}}
  D -- "예" --> E["플랜만 무료로<br/>구독은 두고 계속 확인"]
  D -- "아니오" --> F["구독 만료<br/>카드 삭제"]
  E -- "나중에 승인 확인" --> G["다시 Pro"]
```

- 이 기간의 첫 청구를 오늘 했으면 끝내지 않고 다음 날 한 번 더 해 본다. 청구 작업이 며칠 멈췄다가 다시 돈 날 한꺼번에 끝나는 것을 막는다.
- 키 문제로 멈췄거나 시간이 모자라 청구해 보지 못한 구독은 끝내지 않는다.

### 플랜을 내리다 끊기면

구독을 끝내는 일과 `profiles.plan` 을 `free` 로 내리는 일은 서로 다른 요청이다. 그래서 구독을 끝낼 때 `plan_off_at` 을 함께 적고, 플랜을 내린 뒤 비운다. 값이 남아 있으면 다음 청구 작업이 이어서 내린다. 그 시각보다 늦게 바뀐 플랜(재가입, 운영자가 준 Pro)은 건드리지 않는다.

## 결과를 모를 때

시간 초과, 5xx, 처리 중 응답은 실패가 아니라 "모름"이다. 실제로 결제됐을 수 있어 실패 횟수에 넣지 않고 주문을 붙잡아 둔다.

```mermaid
flowchart TD
  A["pending_order_id 가 남은 구독"] --> B{{"해지를 예약했나?"}}
  B -- "아니오" --> C["같은 주문번호로 다시 요청하고<br/>조회로 확인"]
  B -- "예" --> D["다시 요청하지 않고<br/>조회만"]
  C --> E{{"확실한 답인가?"}}
  D --> E
  E -- "결제됨" --> F["기간 연장<br/>예약이 있으면 그 끝에 해지"]
  E -- "결제 안 됨" --> G["실패로 처리<br/>예약이 있으면 바로 해지"]
  E -- "아직 모름" --> H["그대로 두고 다음 실행"]
```

- 이 동안 화면에는 "결제 결과를 확인하고 있어요"가 뜨고, 카드 변경과 새 가입을 막는다. 해지는 예약할 수 있다.
- 예약한 주문은 토스가 "그런 결제가 없다"고 해도 바로 믿지 않는다. 주문을 만든 때와 예약한 때에서 모두 30분이 지나야 결제되지 않은 것으로 본다(`NOT_FOUND_SETTLE_MS`).
- 승인 금액이 우리 기록과 다르면 Pro 를 열지 않고 주문을 붙잡아 둔다. 로그에 `승인 금액이 기록과 달라요` 가 남는다. 결제사에서 직접 확인한다.
- 하루 넘게 모르면 서버 로그에 `해지를 예약한 결제의 결과를 …일째 확인하지 못했어요` 가 남는다. 토스에서 직접 확인한다.

## 카드 변경

```mermaid
flowchart LR
  A["카드 변경"] --> B["POST /api/billing/card/prepare"] --> C["토스 카드 등록창"] --> D["GET /api/billing/card/confirm"]
  D --> E["새 카드 저장"] --> F["옛 빌링키 삭제"]
  D -- "실패" --> G["기존 카드를 그대로 쓴다"]
```

- 카드만 바꾼다. 상태·결제일·체험·실패 횟수는 그대로이고 **이때 청구하지 않는다.** 결제가 밀린 상태여도 다음 청구 작업이 새 카드로 청구한다.
- 돌아오는 주소의 `ticket` 은 바꾸려던 카드를 가리킨다. 같은 주소를 두 번 열어도 한 번만 바뀐다.
- 해지한 구독은 카드를 바꿀 수 없다. "다시 구독하기"로 새로 등록한다.

## 해지와 해지 예약

```mermaid
flowchart TD
  A["구독 해지<br/>POST /api/billing/cancel"] --> B{{"결과를 모르는<br/>청구가 있나?"}}
  B -- "있음" --> R["해지 예약<br/>cancel_requested_at"]
  R --> R1["청구 작업이 결과와<br/>해지를 한 번에 반영"]
  B -- "없음" --> C{{"결제가 밀렸거나<br/>기간이 끝났나?"}}
  C -- "아니오" --> D["canceled<br/>기간 끝까지 Pro"]
  C -- "예" --> E["expired<br/>바로 무료"]
  D --> F["빌링키 삭제"]
  E --> F
```

- 예약은 결과를 기다리는 동안에만 남는다. `0023` 의 DB 제약이 예약을 빠뜨린 결과 반영을 막는다. 그래서 해지한 사람이 다음 달에 또 청구되지 않는다.
- 토스에서 빌링키를 지우지 못해도 우리 쪽에서 지웠으므로 다시 청구하지 않는다. 로그에 `빌링키 삭제 실패` 가 남는다.
- **탈퇴**하면 `billing_subscriptions` 행이 함께 지워져 더 청구하지 않는다. 결제·환불 기록은 `user_id` 만 비우고 남긴다. 토스의 빌링키는 지우지 않는다.

## 환불

약관(`app/terms/page.tsx` 6절): 결제한 날부터 7일 안에 요청하면, 쓰지 않았을 때 전액, 썼을 때 이용한 날만큼 빼고 환불한다. 계산은 `src/lib/billing/refund.ts` 의 `quoteRefund`.

```mermaid
flowchart TD
  A["환불 요청"] --> B["주문번호 찾기"] --> C["미리 보기<br/>pnpm billing:refund"]
  C --> D{{"금액이 맞나?"}}
  D -- "아니오" --> C
  D -- "예" --> E["--execute 로 실행"]
  E --> F["토스에서 취소"] --> G["취소를 DB 에 기록"]
  G --> H{{"전액인가?"}}
  H -- "예" --> I["구독과 Pro 를 바로 끝냄"]
  H -- "일부" --> J["--keep-pro 또는 --end-pro<br/>고른 대로"]
```

- 지난 이용 기간의 결제를 환불하면 기록만 하고 지금 구독은 그대로 둔다.
- 취소마다 토스의 `transactionKey` 로 한 번만 기록한다. 합계는 DB 함수 `billing_record_refunds()` 가 다시 계산한다.
- 구독·플랜 처리까지 끝나면 `refund_applied_at` 을 적는다. 중간에 끊겼으면 다시 실행할 때 나머지만 한다.

## 웹훅

토스 개발자센터에 `<사이트 주소>/api/webhooks/toss` 를 `PAYMENT_STATUS_CHANGED` 와 `BILLING_DELETED` 로 등록한다. 자동결제 승인은 웹훅을 보내지 않는다. 웹훅은 토스 화면에서 직접 취소한 결제를 우리 DB 에 맞추는 데 쓴다.

```mermaid
flowchart TD
  A["웹훅 도착"] --> B{{"서명이 맞고<br/>5분 안에 보냈나?"}}
  B -- "아니오" --> X["401"]
  B -- "예" --> C{{"이벤트 종류"}}
  C -- "PAYMENT_STATUS_CHANGED" --> D["주문번호만 꺼내<br/>토스에 다시 조회"]
  C -- "BILLING_DELETED · 그 밖" --> E["구독을 바꾸지 않고 200"]
  D --> F{{"반영했나?"}}
  F -- "예 · 바꿀 것 없음 · 불일치" --> G["200"]
  F -- "아직 못 함" --> H["503<br/>토스가 다시 보낸다"]
```

- 본문의 금액·상태는 믿지 않는다. "이 주문을 다시 확인하라"는 신호로만 쓴다.
- 여러 번 와도 결과가 같다. 그래서 받은 웹훅을 따로 기록하지 않는다(`webhook_events` 는 쓰지 않는다).
- `BILLING_DELETED` 는 사실인지 조회할 방법이 없어 로그만 남긴다. 정말 지워졌다면 다음 청구가 거절된다.
- `TOSS_WEBHOOK_SECRET` 은 `TOSS_SECRET_KEY` 와 다른 값이다. 비우면 503 이다.

## 운영자 명령

### 환불

주문번호는 Supabase SQL Editor 에서 찾는다.

```sql
select order_id, amount, status, approved_at, refunded_amount
from public.billing_payments
where user_id = '<사용자 id>'
order by created_at desc;
```

```sh
# 1. 미리 보기. 아무것도 바꾸지 않는다
pnpm billing:refund <주문번호> --env <환경 파일> --unused

# 2. 실제로 환불. 라이브 키면 --live 도 적는다
pnpm billing:refund <주문번호> --env <환경 파일> --unused --live --execute

# 토스 화면에서 이미 취소한 결제를 DB 에만 반영
pnpm billing:refund <주문번호> --env <환경 파일> --sync --execute
```

| 옵션 | 뜻 |
| --- | --- |
| `--env` | 필수. `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TOSS_SECRET_KEY`(포트원은 `PORTONE_` 키 네 개와, 테스트 채널이면 `PORTONE_TEST=1`)가 든 파일. 포트원 키가 있으면 포트원으로 환불한다. 셸이나 `.env` 의 값은 쓰지 않는다. 저장소에 커밋하지 않는다 |
| `--unused` / `--used` | 전액 / 이용한 날만큼 뺀 금액. Pro 를 썼는지는 기록이 없어 운영자가 판단한다 |
| `--keep-pro` / `--end-pro` | 일부만 환불할 때 Pro 를 남길지 끝낼지. 하나를 꼭 고른다 |
| `--amount` + `--reason` | 금액을 직접 정한다. 7일이 지난 결제는 꼭 필요하다. 이미 환불한 금액이 있으면 `--refunded` 도 적는다 |

응답을 놓쳤으면 같은 명령을 다시 실행한다. 먼저 토스에 조회하므로 두 번 환불하지 않는다. 전체 도움말은 `pnpm billing:refund --help`.

### 청구 작업을 직접 실행

```sh
curl -H "Authorization: Bearer <CRON_SECRET>" https://dev.dayflow.cloud/api/cron/billing
```

실제로 청구한다. 운영 주소로 부르면 실제 카드에서 결제된다. 이미 청구한 구독은 다시 청구하지 않는다.

| 응답 필드 | 뜻 |
| --- | --- |
| `paid` · `failed` · `expired` | 청구 성공 · 결제되지 않음 · 구독이 끝남 |
| `unknown` · `busy` · `retry` | 결과를 모름 · 다른 실행이 처리 중 · 다음 실행에서 다시(지난 결제를 확인하지 못해 미룬 것 포함) |
| `refunded` | 앞서 반영하지 못한 전액 환불을 마무리함 |
| `ended` | 해지 기간이 끝나 무료로 바꿈(앞서 못 내린 플랜 포함) |
| `skipped` · `errors` | 다음 실행으로 넘김 · 오류 |
| `halted` | `true` 면 결제사 키·계약 문제로 멈췄다. 키를 먼저 확인한다 |

## 배포 순서

```mermaid
flowchart TD
  A["1. 운영 DB 에<br/>0024 까지 적용"] --> B["2. 표와 열 확인"]
  B --> C["3. main 병합<br/>키가 없으면 '결제 준비 중'"]
  C --> D["4. Vercel 에 결제 키 입력"]
  D --> E["5. 토스에 웹훅 등록"]
  E --> F["6. 다시 배포<br/>이때 결제가 열린다"]
  F --> G["7. 카드 등록 · 청구 작업<br/>웹훅 확인"]
```

1. **DB 가 먼저다.** 코드가 `plan_off_at`(0022)과 `cancel_requested_at`(0023)을 쓴다. 개발 DB 에는 2026-12-29 에 `0024` 까지 적용했다. 운영과 개발 모두 `release.sql` 로 어디까지 적용됐는지 먼저 보고, 빠진 파일을 번호 순서대로 적용한다. `0024` 는 한도를 넘는 기존 행이 없는지 파일 안의 읽기 전용 쿼리로 먼저 확인한다. `profiles` 행이 넘으면 결제 뒤 플랜 갱신도 실패한다.
2. `supabase/checks/release.sql` 을 돌리고, 아래 결과가 4행인지도 본다.

   ```sql
   select table_name, column_name from information_schema.columns
   where table_schema = 'public' and (table_name, column_name) in (
     ('billing_payments', 'refund_applied_at'), ('billing_refunds', 'transaction_key'),
     ('billing_subscriptions', 'plan_off_at'), ('billing_subscriptions', 'cancel_requested_at'));
   ```

3. 토스 키 없이 배포해도 앱은 동작한다. `/api/billing/*` 은 501, 청구 작업은 `{"skipped":"not_configured"}` 다.
4. 운영에는 라이브 키, 개발에는 테스트 키만 넣는다. 라이브 키는 토스 자동결제 계약 뒤에 나온다.

   | 변수 | 없으면 |
   | --- | --- |
   | `NEXT_PUBLIC_TOSS_CLIENT_KEY` | 카드 등록을 시작할 수 없다(501). 빌드 때 고정되므로 재배포가 필요하다 |
   | `TOSS_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | 결제 API 전체가 501 |
   | `CRON_SECRET` | 청구 작업이 503. 운영에서는 카드 등록도 막는다(501) |
   | `TOSS_WEBHOOK_SECRET` | 웹훅이 503 |

   키가 있어도 아래 설정이 어긋나면 새 카드 등록과 카드 변경을 501("결제 준비 중")로 막고, 까닭을 서버 로그에 `[billing] 카드 등록을 막았어요` 로 남긴다(`src/lib/billing/setup.ts`). 이미 구독한 사람의 청구와 해지는 막지 않는다.

   - 클라이언트 키와 시크릿 키의 종류(live·test)가 다르다.
   - 운영에 테스트 키가 있거나, 개발 환경에 라이브 키가 있다.
   - 운영에 `CRON_SECRET` 이 없다.

5. 웹훅 주소는 환경마다 따로 등록한다.
6. 결제를 열기 전에 `src/lib/legal.ts` 의 빈 항목을 채운다. 비어 있으면 약관에 "초안" 안내가 뜬다.

## 포트원으로 바꾸기

토스 대신 포트원 V2 의 카카오페이 정기결제로 청구할 수 있다. 체험·재시도·해지·환불 규칙은 같고 결제사와 통신하는 부분만 다르다. **가짜 응답으로만 시험했다. 실제 포트원에는 아직 연결해 보지 않았다.**

### 키

| 변수(모두 서버 전용) | 넣을 값 |
| --- | --- |
| `PORTONE_STORE_ID` | 상점 아이디 |
| `PORTONE_CHANNEL_KEY` | 카카오페이 정기결제 채널의 채널 키 |
| `PORTONE_API_SECRET` | V2 API 시크릿 |
| `PORTONE_WEBHOOK_SECRET` | 웹훅 시크릿. `whsec_` 로 시작한다 |
| `PORTONE_TEST` | 개발·로컬은 `1`, 운영은 비움 |

- 위의 네 키 중 하나라도 있으면 포트원을 쓴다. 토스 키가 함께 있어도 포트원이 먼저다.
- 네 키 중 일부만 있으면 **결제 전체를 닫는다.** 결제 API 는 501, 청구 작업과 웹훅은 503 이다. 이미 구독한 사람의 청구와 해지도 멈춘다.
- `PORTONE_TEST` 가 운영에 있거나 개발에 없으면 새 등록과 결제 수단 변경만 막는다. 이미 구독한 사람의 청구는 이어진다.
- `SUPABASE_SERVICE_ROLE_KEY` 와 `CRON_SECRET` 은 토스 때와 똑같이 필요하다.

### 포트원 콘솔에서 할 일

1. 카카오페이 채널을 만든다. 테스트 채널의 카카오페이 상점 아이디(CID)는 `TCSUBSCRIP` 이다. 실연동 채널에는 카카오페이 정기결제 계약으로 받은 값을 넣는다.
2. 상점 아이디, 채널 키, V2 API 시크릿을 확인한다.
3. **결제 연동 > 연동 정보 > 결제알림(Webhook) 관리**에서 웹훅을 등록한다. V2 테스트와 V2 실연동에 따로 넣는다.
   - 주소: 테스트는 `https://dev.dayflow.cloud/api/webhooks/portone`, 실연동은 `https://www.dayflow.cloud/api/webhooks/portone`
   - 버전: `2024-04-25`. 옛 버전(`2024-01-01`)이면 우리 서버가 400 으로 답한다.
   - 시크릿: 환경마다 발급해 `PORTONE_WEBHOOK_SECRET` 에 넣는다. 교체할 때는 새로 하나 더 발급하고, 환경 변수를 바꿔 배포한 뒤 옛 것을 만료시킨다.

### 바꾸는 순서

개발 서버에서 1~5 를 먼저 끝내고 운영에서 되풀이한다.

1. **새 등록을 막고, 배포하기 직전에 토스로 만든 구독이 남아 있는지 본다.** `NEXT_PUBLIC_TOSS_CLIENT_KEY` 를 비우고 배포하면 새 등록과 카드 변경만 막히고 청구·해지는 이어진다. 먼저 세고 나중에 막으면 그사이 가입한 사람을 놓친다. 토스 빌링키는 포트원에서 쓸 수 없고, 옮겨 주는 기능도 없다. 아래 결과가 0행이어야 한다. 해지했어도 기간이 남은 사람까지 함께 센다.

   ```sql
   select status, count(*) from public.billing_subscriptions
   where status not in ('none', 'expired') or pending_order_id is not null
   group by status;
   ```

   남아 있으면 바꾸지 않는다. 그대로 바꾸면 코드는 그 구독을 청구하지 않고 오류 로그(`다른 결제사에서 만든 구독이라`)만 남기며, 결제일 뒤 4일이 지나면 Pro 가 꺼진다. 결과를 모르는 주문도 붙잡아 둔다. 이용자가 결제 수단을 카카오페이로 바꾸면 다음 청구 작업부터 이어서 청구한다. 어느 결제사 것인지는 `card_label` 이 "카카오페이"로 시작하는지로 가린다. 개발 DB 의 시험 구독은 환불하거나 계정을 지워 정리한다.
2. 운영은 개인정보처리방침의 결제사 이름과 카드 문구를 먼저 고치고 알린다(`app/privacy/page.tsx`. 시행 7일 전, 중요한 내용은 30일 전). 약관과 랜딩의 "카드 등록" 문구도 본다.
3. 콘솔에 웹훅을 등록하고, Vercel 에 키를 **한꺼번에** 넣는다.
4. 다시 배포한다. 이때부터 포트원으로 결제한다.
5. 직접 해 본다. 운영에서는 실제로 결제된다.
   - PC 와 모바일에서 등록 성공, 창 닫기, 등록 실패
   - 청구 작업으로 첫 결제, 결제 내역의 영수증 링크
   - 일부 환불과 전액 환불, 콘솔에서 직접 취소한 뒤 웹훅 200
   - 결제 수단 변경, 해지

토스로 결제한 옛 주문은 바꾼 뒤에도 환불할 수 있다. 토스 키만 든 환경 파일로 `pnpm billing:refund` 를 실행한다. 토스 화면에서 직접 취소한 것은 웹훅으로 반영되지 않으므로 같은 파일로 `--sync --execute` 를 실행한다.

포트원 키를 지우고 다시 배포하면 토스로 돌아간다. 그때도 포트원으로 만든 구독은 청구되지 않으므로 **되돌리기 전에 1번의 SQL 로 0행인지 똑같이 확인한다.** 포트원에서 새 등록만 막는 설정은 `PORTONE_TEST` 를 그 환경과 반대로 두는 것이다(운영은 `1`, 개발은 비움). 이때 결제 수단 변경도 막힌다.

### 토스와 다른 점

- **빌링키를 브라우저에서 받는다.** 서버가 포트원에 조회해 우리 상점·채널에서 그 고객이 발급한 키이고 테스트·실연동이 맞을 때만 받는다. 결제창 스크립트는 `https://cdn.portone.io/v2/browser-sdk.js` 다.
- 돌아오는 주소에는 `via=kakaopay` 와 `billingKey`(실패하면 `code`)가 붙는다. PC 는 화면이, 모바일은 포트원이 같은 confirm 주소로 보낸다(`src/lib/billing/card-return.ts`).
- 결제 번호(`paymentId`)가 곧 우리 주문번호다. `payment_key` 에도 주문번호가 들어간다.
- 청구 응답에 금액이 없어, 성공해도 결제를 다시 조회해 금액과 상태를 확인한다. 조회가 실패하면 시간이 남는 동안 두 번까지 더 조회한다.
- **결과를 모르는 청구는 다시 보내지 않고 조회만 한다.** 포트원은 멱등키를 3시간만 보관한다. 주문한 지 30분이 지났는데 포트원에 결제가 없으면 주문을 놓고, 그다음 청구 작업에서 새 주문으로 청구한다. 재가입할 때의 즉시 결제는 다시 청구하지 않고 실패로 끝낸다(`service.ts` 의 `settleByLookup`).
- 취소가 바로 끝나지 않고 대기(`REQUESTED`)할 수 있다. 끝날 때까지 환불로 기록하지 않고 또 취소하지도 않는다. 지난 결제의 취소가 대기 중이면 다음 기간도 청구하지 않고 미룬다.
- 웹훅은 `Transaction.Paid`·`PartialCancelled`·`Cancelled` 만 다시 조회한다. 결과를 모르던 주문이면 이때 조회로 마무리해 Pro 를 연다(`portone-webhook.ts` 의 `reconcilePortoneOrder`). 나머지는 200 으로 넘긴다. `BillingKey.Deleted` 는 경고 로그만 남긴다.
- 등록창을 연 사이에 다른 곳에서 가입이 끝나거나 해지하면, 방금 등록한 정기결제는 본인 키인지 조회한 뒤 지운다(`service.ts` 의 `dropUnused`). 조회나 삭제가 실패했거나 로그인이 풀린 채 돌아오면 카카오페이에 남을 수 있지만, 우리 DB 에 저장하지 않으므로 청구되지는 않는다.

### 아직 확인하지 못한 것

문서에 없어 테스트 채널이나 포트원 문의로 확인해야 한다.

| 모르는 것 | 지금 코드의 처리 |
| --- | --- |
| **1년 동안 쓰지 않은 정기결제 등록이 만료되는지.** 연 구독은 1년에 한 번만 청구한다 | 등록이 없다고 나오면 결제 거절로 본다. 3번이면 구독이 끝난다. 연 구독을 열기 전에 꼭 물어본다 |
| 모바일에서 돌아올 때의 쿼리 이름과 취소 코드 | 모르는 모양이면 등록하지 않고 실패로 안내한다 |
| 빌링키 조회에 채널 키가 늘 나오는지 | 없으면 등록을 모두 거절한다 |
| 카카오페이 영수증 주소의 도메인 | `kakaopay.com`·`kakao.com` 이 아니면 영수증 링크를 숨긴다 |
| 카카오페이 정기결제의 부분 취소 | 거절되면 환불 명령이 까닭을 보여 주고 멈춘다 |
| 결제 실패가 고객 탓인지 상점 계약·한도 탓인지 | `FAILED` 는 모두 결제 거절로 세어 3번이면 구독이 끝난다 |
| 콘솔의 웹훅 호출 테스트가 보내는 모양 | 서명이 없으면 401, `type` 이 없으면 400 이 나올 수 있다 |

포트원으로 정해지면 토스 코드를 지운다. 두 결제사를 계속 함께 두지 않는다.

## 데이터

세 테이블 모두 결제 서버(service_role)만 읽고 쓴다. 화면은 `/api/billing` 과 `/api/billing/payments` 가 골라 준 값만 본다.

```mermaid
flowchart LR
  U["auth.users"] -- "탈퇴하면 삭제" --> S[("billing_subscriptions<br/>사람마다 한 행")]
  U -- "탈퇴하면 user_id 만 비움" --> P[("billing_payments<br/>청구마다 한 행")]
  P -- "order_id" --> R[("billing_refunds<br/>취소마다 한 행")]
```

컬럼과 마이그레이션은 [DB](database.md#테이블-지도)에 있다.

## 코드와 테스트

<details>
<summary>파일별 역할</summary>

| 파일 | 역할 |
| --- | --- |
| `src/lib/billing/cycle.ts` | 상태 전이와 날짜 계산. DB·토스를 부르지 않는다 |
| `src/lib/billing/service.ts` | 가입·청구·카드 변경·해지·청구 작업 |
| `src/lib/billing/reconcile.ts` | 토스의 취소를 DB·구독·플랜에 반영. 웹훅·환불 명령·청구 작업(청구 직전 확인 포함)이 함께 쓴다 |
| `src/lib/billing/toss.ts` | 토스 API 호출과 응답 분류 |
| `src/lib/billing/portone.ts`, `src/lib/billing/portone-webhook.ts` | 포트원 API 호출과 응답 분류, 포트원 웹훅 |
| `src/lib/billing/card-return.ts`, `src/lib/billing/client.ts` | 등록창에서 돌아온 값 읽기, 화면의 API 호출과 등록창 열기 |
| `src/lib/billing/setup.ts` | 새 등록을 받아도 되는 설정인지 확인 |
| `src/lib/billing/store.ts` | 결제 테이블 읽기·쓰기(조건부 갱신) |
| `src/lib/billing/server.ts` | 환경 변수로 서비스 조립, 로그인 계정 조회, 요청 검사 |
| `src/lib/billing/card-change.ts`, `src/lib/billing/toss-webhook.ts` | 카드 변경 라우트, 웹훅 라우트의 본체 |
| `src/lib/billing/history.ts`, `src/lib/billing/history-store.ts` | 결제 내역(20건씩)과 영수증 주소 검사 |
| `src/lib/billing/messages.ts` | 화면 문구 |
| `src/lib/payments/plan-sync.ts` | `profiles.plan` 을 바꾸는 유일한 앱 코드. 더 늦은 변경이 있으면 덮지 않는다 |
| `src/components/billing/` | 구독 상태, 결제 내역, 주기 선택, 무료·Pro 비교표. PC 설정과 모바일이 함께 쓴다 |
| `scripts/refund.ts`, `scripts/lib/refund-command.ts` | 환불 명령 |

</details>

테스트 목록과 돌리는 법은 [테스트](testing.md#결제-테스트). 화면에서 체험 시작·카드 변경·첫 결제·해지까지는 가짜 토스로 `e2e/live/billing.spec.ts` 가 확인한다. 실제 토스·포트원과의 연결은 자동 테스트가 없어 개발 서버에서 테스트 키로 확인한다.

## 고칠 때 주의

- `PRO_PRICE` 를 바꾸면 **기존 구독자의 다음 청구부터 바로** 바뀐다. 약관은 가격을 올릴 때 미리 알리고 동의를 받는다고 약속한다.
- 결제 행을 바꿀 때는 항상 조건(`UpdateGuard`)을 붙인다. 읽은 뒤에 해지·청구·카드 변경이 끼어들 수 있다.
- "모름"을 실패로 처리하지 않는다. 새 주문으로 다시 보내면 두 번 청구된다.
- 구독 상태를 `/api/billing` 이 아닌 곳에서 읽어 기능을 잠그지 않는다. 기능 잠금은 `useUserPlan()` 하나로 한다.
- 빌링키·결제 키를 로그나 화면에 내보내지 않는다.

## 관련 문서

- [운영 대응](runbook.md#결제플랜) — 증상별 확인 순서와 응답 코드
- [환경과 배포](environments.md) — 환경 변수 전체, 배포 흐름
- [DB](database.md) — 결제 테이블, 마이그레이션
- [아키텍처](architecture.md#플랜과-결제) — 플랜으로 막힌 기능
- [테스트](testing.md#결제-테스트)
