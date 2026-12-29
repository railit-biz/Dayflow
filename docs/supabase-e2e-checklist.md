# Supabase · 결제 수동 점검표

자동 테스트가 확인하지 못하는 것(실제 로그인, 메일, RLS, 토스 카드 등록)을 브라우저와 DB 에서 직접 확인하는 표다. 아래 칸은 모두 아직 확인하지 않은 상태다. 확인하면 `[x]` 로 바꾸고 줄 끝에 날짜와 환경을 적는다. 이메일 같은 개인정보는 적지 않는다.

```mermaid
flowchart LR
  A["1. 준비"] --> B["2. 로그인 · 가입"]
  B --> C["3. 기록 저장"]
  C --> D["4. 모바일"]
  D --> E["5. 설정"]
  E --> F["6. 결제"]
  F --> G["7. 탈퇴"]
  G --> H["8. 권한"]
```

모두 **개발** 프로젝트와 토스 **테스트** 키로 한다. 운영에서는 배포 뒤 2절의 로그인과 6.1절의 화면 표시만 확인한다.

## 1. 준비

- [ ] DB 에 마이그레이션이 모두 적용돼 있고 [release.sql](../supabase/checks/README.md) 의 모든 행이 `expected structure` 다.
- [ ] 개발 서버(https://dev.dayflow.cloud) 또는 로컬 `pnpm dev`(3000 포트)를 연다. 데모 배너가 보이면 "시작하기" 로 실제 모드로 바꾼다.
- [ ] 이메일 계정 두 개(A, B)와 Google 계정 하나를 준비한다.
- [ ] SQL Editor 를 연다. 아래 쿼리의 `<UID>` 는 `select id, email from auth.users` 로 찾는다.

## 2. 로그인과 가입

### 2.1 보호 화면

- [ ] 로그아웃 상태로 `/dashboard/memo` 를 열면 `/login?next=…` 로 가고, 로그인하면 메모로 돌아온다.
- [ ] 로그인 상태로 `/` 를 열면 `/dashboard` 로 간다.
- [ ] `/tools/crop`, `/tools/pdf`, `/terms`, `/privacy` 는 로그아웃 상태에서도 열린다.

### 2.2 이메일 가입

- [ ] 7자 비밀번호로는 가입할 수 없고 8자부터 된다. 빈칸이 있으면 어느 칸인지 알려 준다.
- [ ] 이용약관과 개인정보처리방침이 새 탭으로 열리고, 두 문서에 "초안" 안내가 없다.
- [ ] 가입하면 메일 확인 화면이 나온다. 메일의 링크를 누르면 로그인된 상태로 앱에 들어온다(메일 확인을 끈 프로젝트는 바로 들어온다).
- [ ] 이미 가입한 이메일로 가입하면 "이미 가입된 이메일이에요" 가 나온다.
- [ ] DB 에 프로필 1행(`plan = 'free'`)과 분류 21개(수입 3·지출 10·구독 8)가 생겼다.

  ```sql
  select id, display_name, plan, plan_updated_at from public.profiles where id = '<UID>';
  select kind, count(*) from public.categories where user_id = '<UID>' group by kind;
  ```

### 2.3 Google 로그인

- [ ] PC 와 모바일에서 Google 로 로그인하면 원래 가려던 화면으로 간다.
- [ ] Google 화면에서 취소하고 돌아오면 안내가 나오고 다시 시도할 수 있다.

### 2.4 비밀번호 재설정

- [ ] 재설정 메일의 링크를 열면 새 비밀번호 화면이 나온다. 바꾼 뒤 새 비밀번호로 로그인된다.
- [ ] 메일 템플릿이 `token_hash` 형식이면 다른 브라우저에서 열어도 된다. 기본 템플릿이면 "요청한 브라우저에서 열어 달라" 는 안내가 나온다.
- [ ] 같은 링크를 다시 열거나 10분이 지나면 새 비밀번호를 정할 수 없고 다시 요청하라고 안내한다.

### 2.5 계정 전환

- [ ] A 로 기록을 만들고 로그아웃한 뒤 B 로 로그인한다. A 의 기록·분류·설정이 한순간도 보이지 않는다.

## 3. 기록 저장 (PC)

공통: 추가 → 새로고침 → 수정 → 새로고침 → 삭제 → 새로고침. 매번 값이 유지되는지 본다. 네트워크를 끊고 저장하면 입력이 남고 다시 시도할 수 있어야 한다.

| 확인 | 화면 | 특히 볼 것 |
| --- | --- | --- |
| [ ] 거래 | `/dashboard/txns` | 날짜·시간·거래 상대까지 유지된다. DB 의 `amount` 는 양수다. 오전 9시 전 기록의 날짜가 밀리지 않는다 |
| [ ] 새 분류 | 두 탭에서 같은 새 분류로 거래 저장 | 거래는 둘 다 남고 분류는 하나다 |
| [ ] 거래 가져오기 | 거래 가져오기 | 같은 내역을 다시 넣으면 중복으로 빠진다. 되돌리기는 이번에 넣은 것만 지운다 |
| [ ] 반복 거래 | 거래 → 반복 · 자동 분류 | 지난 달부터 시작하는 규칙을 만들면 밀린 거래가 생긴다. 무료 계정의 네 번째 규칙은 추가되지 않는다 |
| [ ] 자동 분류 · 저축 목표 | 거래 → 반복 · 자동 분류, 저축 목표 | 무료 한도(5개, 1개)를 넘으면 추가되지 않는다 |
| [ ] 일정 | `/dashboard/calendar` | 23:30 일정과 매월 반복 일정의 날짜가 맞다. 종일·시간 없음이 유지된다 |
| [ ] 구독 | `/dashboard/subs` | 월 31일, 연 2월 29일을 저장하고 다시 열면 날짜가 그대로다. 일시정지하면 합계에서 빠진다 |
| [ ] 메모 | `/dashboard/memo` | 입력하다 바로 다른 메모로 옮겨도 저장된다. 삭제하면 되돌릴 수 없다 |
| [ ] 스티커 | 홈 | 무료 3장에서 추가가 막힌다. 크기가 새로고침 뒤에도 유지된다 |
| [ ] 할 일 | 홈 | 완료 표시가 유지된다. 순서는 새로고침하면 바뀔 수 있다([알려진 불일치](schema-alignment.md#알아-둘-불일치)) |
| [ ] 오늘의 한 줄 | 홈 | 여러 번 고쳐도 하루에 한 행이다 |
| [ ] 고정 정보 | 홈 | 고치고 지운 것이 유지된다 |
| [ ] 검색 | ⌘K | 찾은 거래와 일정이 편집 창으로 열린다 |

- [ ] 거래가 1,000건이 넘는 계정에서 화면의 전체 건수와 DB 의 행 수가 같다.

  ```sql
  select count(*) from public.transactions where user_id = '<UID>';
  ```

- [ ] 두 브라우저로 같은 계정을 연다. 다른 쪽의 변경은 새로고침해야 보인다(실시간 동기화는 없다).

## 4. 모바일 (폭 768px 이하 또는 가로로 돌린 폰)

- [ ] 거래·일정·구독·메모를 추가·수정·삭제하고 새로고침 뒤에도 유지된다.
- [ ] 내일 23:30 일정을 저장하면 캘린더가 그 날짜로 이동한다.
- [ ] 메모 링크(`/dashboard/memo?id=…`)를 PC 와 모바일에서 열면 같은 메모다.
- [ ] 뒤로 가기가 시트·메뉴·탭을 차례로 닫는다.
- [ ] 프로필에서 이름을 바꾸면 새로고침 뒤에도 유지된다.

## 5. 설정

- [ ] 이름을 바꾸면 사이드바와 `profiles.display_name` 이 함께 바뀐다.
- [ ] 비밀번호를 바꾼다. 현재 비밀번호가 틀리면 막히고, 새 비밀번호는 8자 이상이다. Google 전용 계정은 폼이 잠기고 안내가 나온다.
- [ ] 다크 모드·포인트 컬러·월급일이 다른 브라우저에서 로그인해도 같다.
- [ ] 두 기기에서 서로 다른 설정을 바꿔도 둘 다 남는다.
- [ ] 거래 CSV 를 스프레드시트로 열면 한글이 깨지지 않고 거래 상대 열이 있다.
- [ ] 주요 기록 JSON 에 거래·일정·메모·스티커·할 일·구독·고정 정보·오늘의 한 줄·예산과 반복 거래·자동 분류·저축 목표가 모두 있다.

## 6. 결제

무료 계정으로 시작한다. 테스트 키라 실제 돈은 나가지 않는다. 흐름은 [README](../README.md#결제-토스페이먼츠-자동결제), 상태 이름은 [Supabase 구조](supabase-plan.md#결제-테이블)에 있다.

DB 상태를 볼 때 쓰는 쿼리다. 빌링키는 조회하지 않는다.

```sql
select status, billing, card_label, trial_used, current_period_end, next_charge_at,
       failed_count, pending_order_id, plan_off_at
from public.billing_subscriptions where user_id = '<UID>';

select order_id, status, amount, approved_at, period_end, refunded_amount
from public.billing_payments where user_id = '<UID>' order by created_at desc;

select plan, plan_updated_at from public.profiles where id = '<UID>';
```

### 6.1 가입

- [ ] 설정 › 계정 · 결제와 모바일 업그레이드 시트에 월 3,900원, 연 39,000원과 "3일 무료 체험" 이 보인다. 바로 결제되는지, 언제 결제되는지 적혀 있다.
- [ ] 카드 등록창을 닫으면 무료 그대로이고 다시 시도할 수 있다.
- [ ] 카드를 등록하면 "Dayflow Pro를 시작했어요" 가 나온다. DB 는 `trialing`, `plan = 'pro'`, `next_charge_at` 이 3일 뒤다. 결제 기록은 없다.
- [ ] 브라우저에서 돌아온 주소를 한 번 더 열어도 두 번 등록되지 않는다.
- [ ] 스티커 12장, 연간 분석, 홈 위젯 편집이 열린다.

### 6.2 정기 청구

- [ ] 첫 결제일을 당긴 뒤 청구 작업을 부른다. **개발 DB 에서만** 한다.

  ```sql
  update public.billing_subscriptions
     set next_charge_at = now() - interval '1 minute', current_period_end = now() - interval '1 minute'
   where user_id = '<UID>' and status in ('trialing', 'active');
  ```

  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/billing
  ```

- [ ] 응답의 `paid` 가 1 이다. DB 는 `active` 이고 다음 결제일이 한 주기 뒤다. 결제 내역에 금액과 영수증이 나온다.
- [ ] 바로 한 번 더 부르면 새 결제가 생기지 않는다.
- [ ] `Authorization` 없이 부르면 401 이다.

### 6.3 카드 변경과 해지

- [ ] 카드를 바꾸면 카드 표시만 바뀌고 결제일과 상태는 그대로다. 바꾸는 순간에는 결제되지 않는다.
- [ ] 해지하면 `canceled` 가 되고 "언제까지 Pro 를 쓸 수 있는지" 가 나온다. 빌링키가 지워진다(`select billing_key is null …`).
- [ ] 기간 안에 다시 구독하면 바로 결제되지 않고 원래 기간 끝에 결제가 예약된다.
- [ ] 해지한 뒤 `current_period_end` 를 과거로 바꾸고 청구 작업을 부르면 `expired`, `plan = 'free'` 가 된다. 기존 기록은 그대로다.
- [ ] 다시 가입하면 체험 없이 바로 결제된다. 화면도 그렇게 안내한다.
- [ ] 결제 결과를 확인하는 중(`pending_order_id` 가 있음)에는 새 결제나 카드 변경을 시작할 수 없다. 해지는 예약되고, 결과가 나오면 함께 처리된다.
- [ ] 해지한 뒤 가입할 때의 `/api/billing/confirm?…` 주소를 다시 열어도 구독이 되살아나지 않는다.

### 6.4 환불과 웹훅

- [ ] `pnpm billing:refund <주문번호> --env <환경 파일> --unused` 가 금액만 보여 주고 아무것도 바꾸지 않는다.
- [ ] `--execute` 를 붙이면 토스에서 취소되고 `refunded_amount` 가 채워지며 Pro 가 끝난다. 같은 명령을 다시 실행해도 두 번 환불되지 않는다.
- [ ] 토스 개발자센터나 상점관리자에서 직접 취소하면 웹훅이 와서 같은 결과가 된다. 개발자센터의 웹훅 기록이 200 이다.
- [ ] 서명이 틀린 요청은 401 이다([보내는 방법](../README.md#웹훅)).

### 6.5 결제를 끈 상태

- [ ] `TOSS_SECRET_KEY` 가 없는 환경에서는 "결제 준비 중이에요" 가 나오고 결제 버튼이 없다.

## 7. 계정 삭제

테스트 계정으로만 한다. 자세한 동작은 [delete-account](../supabase/functions/delete-account/README.md).

- [ ] PC 설정 › 데이터와 모바일 프로필에서 모두 탈퇴 창이 열린다.
- [ ] 비밀번호 계정의 오래된(5분 넘은) 토큰으로 함수를 직접 부르면 401 `reauthentication required` 다.
- [ ] 비밀번호가 틀리면 지워지지 않는다. Google 전용 계정은 `삭제` 만 입력하면 된다.
- [ ] 탈퇴하면 첫 화면으로 가고 같은 계정으로 로그인할 수 없다.
- [ ] 기록과 구독은 사라지고 결제 기록은 `user_id` 가 비워진 채 남는다.

  ```sql
  select 'users' as t, count(*) from auth.users where id = '<UID>'
  union all select 'profiles', count(*) from public.profiles where id = '<UID>'
  union all select 'transactions', count(*) from public.transactions where user_id = '<UID>'
  union all select 'notes', count(*) from public.notes where user_id = '<UID>'
  union all select 'ledger_rules', count(*) from public.ledger_rules where user_id = '<UID>'
  union all select 'billing_subscriptions', count(*) from public.billing_subscriptions where user_id = '<UID>';
  -- 모두 0
  select order_id, user_id from public.billing_payments where order_id = '<탈퇴 전에 적어 둔 주문번호>';
  ```

## 8. 권한

로그인한 B 의 토큰으로 REST 를 직접 부른다. 토큰은 개발자 도구 Network 의 Supabase 요청 헤더에서 복사한다. 기록에 남기지 않는다.

```bash
API="$NEXT_PUBLIC_SUPABASE_URL/rest/v1"
H=(-H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" -H "Authorization: Bearer $B_TOKEN")

curl "$API/notes?select=id,user_id" "${H[@]}"
curl -i "$API/billing_subscriptions?select=status" "${H[@]}"
curl -i -X PATCH "$API/profiles?id=eq.<B_UID>" "${H[@]}" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" -d '{"plan":"pro"}'
```

- [ ] `notes` 에는 B 의 행만 나온다.
- [ ] `billing_subscriptions` 는 `permission denied` 로 거절된다. `billing_payments`, `billing_refunds` 도 같다.
- [ ] `plan` 을 바꾸는 요청은 오류 없이 끝나지만 응답의 `plan` 은 `free` 그대로다.
- [ ] A 의 메모 id 로 수정하거나 삭제하면 바뀌는 행이 없다.
