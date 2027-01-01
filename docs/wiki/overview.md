# 서비스 한눈에

[← 위키 홈](README.md)

Dayflow 는 가계부·일정·메모·정기구독을 한곳에 적는 웹앱이다(https://www.dayflow.cloud). 이 페이지는 처음 보는 사람이 그림만 보고 전체를 이해하도록 만들었다. 모르는 말은 [맨 아래 용어](#용어)에 있다.

| 알고 싶은 것 | 볼 그림 |
| --- | --- |
| 무엇을 하는 서비스인가 | [1. 서비스 지도](#1-서비스-지도) · [2. 이용자 여정](#2-이용자-여정) · [3. 화면 이동 지도](#3-화면-이동-지도) |
| 무엇으로 돌아가나 | [4. 시스템 구성](#4-시스템-구성) · [5. 데이터가 저장되는 길](#5-데이터가-저장되는-길) · [6. 데이터 관계도](#6-데이터-관계도) |
| 누가 무엇을 볼 수 있나 | [7. 로그인과 화면 보호](#7-로그인과-화면-보호) |
| 돈은 어떻게 받나 | [8. Pro 결제의 일생](#8-pro-결제의-일생) · [9. 무료와 Pro](#9-무료와-pro) |
| 고친 것이 어떻게 나가나 | [10. 코드가 배포되는 길](#10-코드가-배포되는-길) |

## 1. 서비스 지도

이용자가 할 수 있는 일과 그 일을 하는 화면이다. 이미지 도구만 로그인 없이 쓴다.

```mermaid
flowchart LR
  U(("이용자"))
  U --> T["이미지 도구<br/>로그인 없이"]
  U --> H["홈"]
  U --> L["거래"]
  U --> S["정기구독"]
  U --> C["캘린더"]
  U --> M["메모"]
  U --> K["계산기"]
  U --> E["환경설정"]
  T --> T1["이미지 자르기<br/>이미지 여러 장을 PDF 로"]
  H --> H1["오늘의 예산 · 다가오는 일<br/>할 일 · 스티커 · 하루 기록"]
  L --> L1["한 줄 기록 · 분석<br/>은행 내역 가져오기<br/>반복 거래 · 예산<br/>자동 분류 · 저축 목표"]
  S --> S1["구독 목록 · 월 합계<br/>결제 3일 전부터 홈에 표시"]
  C --> C1["일정 · 반복 일정<br/>'내일 3시 회의'<br/>한 줄로 추가"]
  M --> M1["폴더 · 태그 · 서식 · 자동 저장"]
  K --> K1["연봉 실수령 · 대출 이자"]
  E --> E1["월급일 · 테마 · 내보내기 · 탈퇴<br/>Pro 가입 · 해지"]
```

앱의 "정기구독"은 이용자가 적어 두는 넷플릭스 같은 구독이고, "Pro"는 Dayflow 에 내는 이용료다. 둘은 관계없다. 자세히: [기능별 가이드](features.md)

## 2. 이용자 여정

처음 방문부터 탈퇴까지다. 결제하지 않아도 무료로 계속 쓸 수 있고, 무료로 돌아와도 기록은 지워지지 않는다.

```mermaid
flowchart TD
  A["검색 · 링크로 처음 방문"] --> B["랜딩<br/>저장되지 않는 체험 영역"]
  A --> T["무료 이미지 도구"]
  T --> B
  B --> C["가입<br/>이메일 또는 Google"]
  C --> D["첫 기록<br/>거래 · 일정 · 메모"]
  D --> E["무료로 계속 사용"]
  E -- "한도에 닿거나<br/>분석이 더 필요하면" --> F["카카오페이 등록<br/>7일 무료 체험"]
  F --> G["자동 결제<br/>월 3,900원 · 연 39,000원"]
  F -- "해지" --> H["남은 기간까지 Pro"]
  G -- "해지" --> H
  H --> E
  E -- "탈퇴" --> X["기록 삭제<br/>결제 기록만 이름 없이 보관"]
```

체험은 계정마다 한 번이다. 탈퇴는 Pro 를 쓰는 중에도 할 수 있고, 그러면 더 청구하지 않는다. 자세히: [랜딩·데모](features.md#랜딩데모), [수익화](../monetization-plan.md), [탈퇴 함수](../../supabase/functions/delete-account/README.md)

## 3. 화면 이동 지도

주소는 같고 화면만 두 벌이다. 폭 768px 이하이거나 가로로 돌린 휴대폰이면 모바일 화면이 뜬다.

**PC** 는 왼쪽 사이드바로 옮겨 다닌다. 어디서든 ⌘K(Ctrl+K)로 기록과 메뉴를 찾는다.

```mermaid
flowchart LR
  SB["사이드바"]
  SB --> H["홈"]
  SB --> G1["머니"]
  SB --> G2["일상"]
  SB --> G3["도구"]
  SB --> ST["환경설정"]
  G1 --> TX["거래<br/>내역 · 분석 · 예산<br/>저축 목표 · 반복·자동 분류"]
  G1 --> SU["정기구독"]
  G2 --> CA["캘린더"]
  G2 --> ME["메모"]
  G3 --> SA["연봉 계산기"]
  G3 --> LO["대출 이자 계산기"]
  G3 --> IM["이미지 자르기 · 이미지 → PDF<br/>사이드바는 그대로"]
  ST --> S1["프로필 · 테마 · 가계부<br/>알림 · 도구 · 보안<br/>데이터 · 계정과 결제"]
```

**모바일** 은 아래 탭 네 개로 옮겨 다닌다. 가운데 ＋ 버튼은 보고 있는 화면에 맞는 것을 추가한다.

```mermaid
flowchart LR
  TB["아래 탭"]
  TB --> H["홈"] -- "＋" --> A1["거래 기록"]
  TB --> L["거래<br/>내역 · 분석 · 예산<br/>저축 목표 · 반복·자동 분류"] -- "＋" --> A1
  TB --> C["캘린더"] -- "＋" --> A2["고른 날에 일정 추가"]
  TB --> M["메모"] -- "＋" --> A3["새 메모"]
```

나머지 화면은 오른쪽 위 프로필 버튼을 눌러 "내 메뉴"에서 연다.

```mermaid
flowchart LR
  PB["프로필 버튼"] --> MN["내 메뉴<br/>결제 알림 · 월급일"]
  MN --> P["프로필"]
  MN --> S["구독 관리"]
  MN --> T["테마 · 모양"]
  MN --> K["연봉 · 대출 계산기"]
  MN --> I["이미지 도구"]
  P --> P1["이름 · 비밀번호<br/>거래 내보내기<br/>Pro · 결제 내역<br/>로그아웃 · 계정 삭제"]
```

입력 창(시트)이 떠 있을 때 뒤로가기를 누르면 화면이 아니라 그 창만 닫힌다. 자세히: [PC·모바일 공유 구조](architecture.md#화면-srcscreens과-pc모바일-공유)

## 4. 시스템 구성

이용자가 쓰는 동안 누가 누구와 이야기하는지다. 기록은 브라우저가 Supabase 와 직접 주고받고, 돈이 걸린 일만 우리 서버를 거친다.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 25}}}%%
flowchart TD
  B["이용자의 브라우저"]
  CR["Vercel Cron<br/>매일 오전 10시"]
  subgraph VC["Vercel (서울)"]
    N["Next.js<br/>화면 · 결제 서버"]
  end
  subgraph SBG["Supabase"]
    AU["Auth<br/>로그인"]
    DB[("DB<br/>기록 · 결제 상태")]
    EF["Edge Function<br/>탈퇴 처리"]
  end
  T["포트원 · 카카오페이"]
  SE["Sentry<br/>오류 수집"]
  B -- "화면 요청 · 결제 요청" --> N
  B -- "로그인" --> AU
  B -- "기록 읽기 · 저장" --> DB
  B -- "탈퇴" --> EF
  B -- "카카오페이 결제창" --> T
  CR -- "청구 작업 시작" --> N
  N -- "플랜 · 구독 상태" --> DB
  N -- "청구 · 조회" --> T
  T -- "취소 알림" --> N
  N -. "오류" .-> SE
```

Sentry 로는 브라우저의 오류도 간다. Google 로그인은 Supabase Auth 가 Google 과 주고받는다.

같은 구성이 **운영과 개발 두 벌** 있다. 개발에서 무엇을 해도 운영 데이터와 실제 돈에는 닿지 않는다.

```mermaid
flowchart LR
  GH["GitHub 저장소"]
  DNS["가비아 DNS<br/>dayflow.cloud 주소 연결"]
  subgraph PROD["운영"]
    P["Vercel dayflow<br/>www.dayflow.cloud"] --> PD[("운영 Supabase")]
    P --> PT["포트원 실연동 채널"]
  end
  subgraph DEV["개발"]
    D["Vercel dayflow-dev<br/>dev.dayflow.cloud"] --> DD[("개발 Supabase")]
    D --> DT["포트원 테스트 채널"]
  end
  GH -- "main" --> P
  GH -- "develop" --> D
  DNS -.-> P
  DNS -.-> D
```

GitHub Actions 는 두 가지 일을 한다. 푸시할 때마다 코드를 검사하고, 주 2회 Supabase 가 응답하는지 확인한다(GitHub 에 등록한 프로젝트 하나만). 자세히: [환경과 배포](environments.md), [운영 · 개발 환경](../dev-environment.md)

## 5. 데이터가 저장되는 길

"커피 4,500" 을 저장하면 일어나는 일이다. 화면은 저장소에만 말을 걸고, 저장소가 진짜 DB 와 데모 메모리 중 하나를 쓴다.

```mermaid
flowchart TD
  A["화면<br/>저장 버튼"] --> B["도메인 훅<br/>useTransactions"]
  B --> C["저장소"]
  C --> D{{"데모 모드인가?"}}
  D -- "아니오" --> E["Supabase 로 전송"]
  E --> F{{"RLS<br/>내 기록인가?"}}
  F -- "예" --> G[("DB 에 저장")]
  F -- "아니오" --> X["거절"]
  D -- "예" --> M["브라우저 메모리에만 저장"]
  G --> R["저장된 값으로<br/>화면을 새로 그림"]
  M --> R
```

| | 실제 사용 | 데모 모드 |
| --- | --- | --- |
| 들어가는 법 | 로그인 | 개발용 `pnpm dev:demo` 또는 개발 도구의 전환 버튼. 운영 이용자에게는 없다 |
| 데이터 | 내가 적은 기록 | 오늘 날짜에 맞춘 예시 |
| 새로고침하면 | 그대로 있다 | 처음 예시로 돌아간다 |
| 플랜 | 결제 상태대로 | 늘 무료, 결제 불가 |

반복 거래·예산, 자동 분류, 저축 목표는 저장소를 거치지 않고 전용 훅이 Supabase 를 부른다. RLS 를 거치는 것은 같다. 자세히: [클라이언트 데이터 레이어](architecture.md#클라이언트-데이터-레이어)

## 6. 데이터 관계도

테이블은 모두 20개다. 주요 열만 적었고, 거의 모든 테이블이 `auth.users`(로그인 계정)에 매달려 있어 계정을 지우면 함께 지워진다.

**계정과 가계부**

```mermaid
erDiagram
  users["auth.users"] {
    uuid id PK
  }
  profiles {
    uuid id PK, FK
    text plan "free 또는 pro"
    jsonb preferences "환경설정"
  }
  transactions {
    text kind "수입 · 지출"
    numeric amount
    timestamptz occurred_at
    uuid category_id FK
  }
  subscriptions {
    text name
    numeric amount
    text cycle "월 · 연"
    uuid category_id FK
  }
  categories {
    text name
    text kind
    uuid parent_id FK
  }
  users ||--|| profiles : "가입하면 생김"
  users ||--o{ categories : "가입하면 21개"
  categories |o--o{ transactions : "분류"
  categories |o--o{ subscriptions : "분류"
```

선이 겹치지 않게 뺀 것: `transactions`·`subscriptions` 에도 `user_id` 가 있고, 둘 다 `accounts`(계좌)에 연결할 수 있다. 앱은 계좌를 만들지 않고 읽기만 한다.

**규칙과 목표**

```mermaid
erDiagram
  users["auth.users"] {
    uuid id PK
  }
  ledger_rules {
    text kind "반복 거래 · 예산"
    bigint amount
    date next_month
  }
  category_rules {
    text party "상대방"
    text category
  }
  savings_goals {
    bigint target
    bigint saved
    date deadline
  }
  users ||--o{ ledger_rules : "반복 · 예산"
  users ||--o{ category_rules : "자동 분류"
  users ||--o{ savings_goals : "저축 목표"
```

**일정 · 메모 · 할 일**

```mermaid
erDiagram
  users["auth.users"] {
    uuid id PK
  }
  calendar_events {
    text title
    timestamptz starts_at
    text recurrence_rule
  }
  notes {
    text title
    text body
    text folder
  }
  checklist_items {
    text content
    boolean done
  }
  users ||--o{ calendar_events : "일정"
  users ||--o{ notes : "메모"
  users ||--o{ checklist_items : "할 일"
```

**홈의 보드**

```mermaid
erDiagram
  users["auth.users"] {
    uuid id PK
  }
  sticky_notes {
    text color
    text body
  }
  daily_logs {
    date date "하루 한 행"
    text mood
    text one_line
  }
  pinned_info {
    text value
  }
  users ||--o{ sticky_notes : "스티커"
  users ||--o{ daily_logs : "하루 기록"
  users ||--o{ pinned_info : "고정 정보"
```

**Pro 결제** (서버만 읽고 쓴다)

```mermaid
erDiagram
  users["auth.users"] {
    uuid id PK
  }
  billing_subscriptions {
    uuid user_id PK, FK
    text status
    text billing_key "카드 대신 쓰는 키"
    timestamptz next_charge_at
    text pending_order_id
  }
  billing_payments {
    text order_id PK
    uuid user_id FK "탈퇴하면 비움"
    integer amount
    text status
  }
  billing_refunds {
    text transaction_key PK
    text order_id FK
    integer amount
  }
  users ||--o| billing_subscriptions : "한 사람에 한 행"
  users |o--o{ billing_payments : "청구마다 한 행"
  billing_payments ||--o{ billing_refunds : "취소마다 한 행"
```

남은 하나 `webhook_events` 는 지금 쓰지 않는다. 자세히: [DB](database.md#테이블-지도), [필드 대응표](../schema-alignment.md)

## 7. 로그인과 화면 보호

세 겹으로 막는다. 앞의 두 겹은 화면을, 마지막 한 겹은 데이터를 지킨다. 화면을 뚫어도 남의 기록은 읽을 수 없다.

```mermaid
flowchart TD
  A["/dashboard 를 연다"] --> P{{"1. 서버 입구 proxy.ts<br/>로그인했나?"}}
  P -- "예" --> L{{"2. 대시보드 레이아웃<br/>세션이 아직 유효한가?"}}
  P -- "아니오" --> LG["로그인 화면<br/>가려던 주소를 기억"]
  L -- "아니오" --> LG
  LG -- "이메일 · 비밀번호" --> OK["가려던 화면으로"]
  LG -- "Google · 메일 링크" --> CB["/auth/callback<br/>로그인 완료 처리"]
  CB --> OK
  OK --> A
  L -- "예" --> D["화면을 그리고 기록 요청"]
  D --> R{{"3. DB 의 RLS<br/>내 기록인가?"}}
  R -- "예" --> V["보인다"]
  R -- "아니오" --> X["없는 것으로 답한다"]
```

메일 링크는 가입 확인과 비밀번호 재설정이다. 재설정 링크는 새 비밀번호 화면으로 간다. 자세히: [인증](architecture.md#인증), [로그인 문제 대응](runbook.md#로그인인증)

## 8. Pro 결제의 일생

정기 청구는 결제사에 맡기지 않는다. 우리 서버가 매일 오전 10시에 결제일이 된 구독을 찾아 청구한다.

```mermaid
flowchart TD
  A["카카오페이 등록"] --> B["7일 무료 체험<br/>Pro 시작"]
  A -- "체험을 이미 썼으면" --> C
  B -- "체험이 끝나면" --> C["청구"]
  C --> D{{"결과는?"}}
  D -- "성공" --> E["다음 결제일까지 Pro"]
  E -- "결제일" --> C
  D -- "결제 거절" --> F["Pro 를 유지하며<br/>다음 날 다시 청구"]
  F --> C
  D -- "결과를 모름" --> G["새로 청구하지 않고<br/>다음 날 결과부터 확인"]
  G --> D
  F -- "3번 연속 거절" --> Z["무료로 전환"]
  G -- "결제일 뒤 4일이 지나면" --> Z
```

이용자나 운영자가 중간에 하는 일은 다음과 같다.

```mermaid
flowchart LR
  P["Pro 이용 중"]
  P -- "결제 수단 변경" --> C["결제일은 그대로<br/>다음 청구부터 새 결제 수단"]
  P -- "해지" --> X["결제 키 삭제<br/>낸 기간까지 Pro"] --> Z["무료"]
  P -- "전액 환불" --> R["Pro 바로 종료"] --> Z
  P -- "일부 환불" --> Q["Pro 를 남길지<br/>운영자가 고름"]
```

- 청구 결과를 모르는 동안 받은 해지는 예약해 두고, 결과가 나오면 함께 처리한다.
- 정기 청구 직전에 지난 결제가 환불됐는지 포트원에 확인한다. 전액 환불한 사람을 다시 청구하지 않으려는 것이다.
- 결제일 뒤 4일이 지나도 결제되지 않으면 Pro 를 끈다. 결과를 모르던 청구가 나중에 성공으로 확인되면 다시 켠다.
- 환불은 운영자가 명령으로 한다. 이용자 화면에는 환불 버튼이 없다.

자세히: [결제](billing.md)

## 9. 무료와 Pro

기록하는 일은 모두 무료다. 자동화·분석·더 많은 개수가 Pro 다.

| 기능 | 무료 | Pro |
| --- | --- | --- |
| 거래·일정·메모·구독 기록, 은행 내역 가져오기, 내보내기 | 제한 없음 | 제한 없음 |
| 스티커 메모 | 3장 | 12장 |
| 반복 거래 | 3개 | 제한 없음 |
| 분류별 예산 | 3개 | 제한 없음 |
| 자동 분류 | 5개 | 제한 없음 |
| 저축 목표 | 1개 | 제한 없음 |
| 연간 분석 | — | O |
| 분류별 전월 비교 · 절약 가능액 | — | O |
| 정기결제 후보의 결제일 · 연간 예상액 | 후보 이름만 | O |
| 홈 위젯 순서 · 숨김 | 기본 배치 | O |

개수 한도는 화면과 DB 두 곳에서 막고, 나머지는 화면에서만 막는다. 자세히: [플랜으로 막힌 기능](architecture.md#플랜으로-막힌-기능)

## 10. 코드가 배포되는 길

코드는 병합하면 저절로 배포되고, DB 변경은 사람이 직접 적용한다. 그래서 **늘 DB 가 먼저**다.

```mermaid
flowchart TD
  F["feature 브랜치<br/>pnpm verify"] -- "푸시" --> CI["GitHub Actions 검사"]
  CI --> Q1{{"DB 변경이<br/>있나?"}}
  Q1 -- "있음" --> D1["개발 DB 에 적용<br/>release.sql 로 확인"]
  Q1 -- "없음" --> M1
  D1 --> M1["develop 병합"]
  M1 -- "자동 배포" --> S1["dev.dayflow.cloud<br/>에서 확인"]
  S1 --> Q2{{"DB 변경이<br/>있나?"}}
  Q2 -- "있음" --> D2["운영 DB 에 적용<br/>release.sql 로 확인"]
  Q2 -- "없음" --> M2
  D2 --> M2["main 병합"]
  M2 -- "자동 배포" --> S2["www.dayflow.cloud"]
```

- 급한 수정은 `main` 에서 `hotfix/…` 를 따서 `main` 에 병합하고, `main` 을 `develop` 에 다시 병합한다.
- 탈퇴 함수(Edge Function)도 자동으로 배포되지 않는다. 고치면 운영과 개발에 각각 올린다.

자세히: [환경과 배포](environments.md#브랜치와-배포-흐름), [마이그레이션 추가하기](database.md#마이그레이션-추가하기), [테스트](testing.md#ci)

## 용어

| 말 | 뜻 |
| --- | --- |
| Next.js | 화면과 서버 코드를 함께 만드는 웹 도구. Dayflow 의 앱이 이것으로 돼 있다 |
| Vercel | 앱을 인터넷에 띄워 주는 곳. 정해진 시각에 작업을 부르는 Cron 도 여기 있다 |
| Supabase | 로그인(Auth)과 DB 를 맡는 곳. 작은 서버 함수(Edge Function)도 돌린다 |
| RLS | DB 가 "이 사람의 행인가"를 행마다 확인하는 규칙 |
| 마이그레이션 | DB 구조를 바꾸는 번호 붙은 SQL 파일 |
| 빌링키 | 카드번호 대신 쓰는 포트원의 결제 키. 카드번호는 우리에게 오지 않는다 |
| 웹훅 | 포트원이 "결제가 바뀌었다"고 우리 서버에 먼저 알리는 요청 |
| 브랜치 | 코드의 작업 갈래. `develop` 은 개발 서버, `main` 은 운영에 나간다 |
