# 기능별 가이드

[← 위키 홈](README.md)

사용자 기능마다 화면·데이터 훅·로직·DB·테스트가 어디 있는지와, 깨뜨리면 안 되는 규칙을 모았다. 기능을 고치기 전에 해당 절을 먼저 읽는다. 화면 디자인 규칙은 [docs/redesign-2026-12.md](../redesign-2026-12.md) §5, 테이블 정의는 [database.md](database.md) 에 있다.

## 기능 지도

```mermaid
flowchart LR
  A["대시보드"] --> H["홈"]
  A --> T["거래"]
  A --> C["캘린더"]
  A --> M["메모"]
  A --> S["구독"]
  A --> E["설정"]
  A --> K["계산기"]
  H --> H1["오늘의 예산 · 다가오는 일<br/>스티커 · 체크리스트 · 기록"]
  T --> T1["내역 · 분석(연간 분석)<br/>가져오기"]
  T --> T2["예산 · 저축 목표<br/>반복 거래 · 자동 분류"]
  E --> E1["월급일 · 테마 · 내보내기<br/>계정 · Pro 구독"]
  P["로그인 없이"] --> P1["랜딩 · 이미지 도구<br/>약관 · 처리방침"]
```

각 절은 그림과 주의점을 먼저 보여 주고, 파일 위치와 세부 규칙은 접어 두었다.

## 한눈에

| 기능 | 화면 경로 | 핵심 코드 | 테스트 |
| --- | --- | --- | --- |
| [거래 내역·분석](#거래-내역분석) | `/dashboard/txns` | `src/screens/txns/TxnsPage.tsx`, `src/screens/txns/txnTabs.ts`, `src/screens/txns/summary.ts` | `tests/txn-summary.test.ts`, `tests/txns-calculations.test.ts`, `tests/txns-screen.test.ts`, `tests/mobile-ledger-views.test.ts`, `e2e/desktop.spec.ts` |
| [거래 가져오기](#거래-가져오기) | 거래 화면 "거래 가져오기" | `src/lib/woori-import.ts`, `src/lib/transaction-import.ts` | `tests/woori-import.test.ts`, `tests/transaction-import-preview.test.ts`, `tests/import-preview-view.test.ts`, `e2e/transaction-import.spec.ts` |
| [빠른 기록](#빠른-기록자연어-파싱) | 거래·일정 모달, 홈 상단 입력 | `src/lib/txn-parse.ts`, `src/lib/quick-txn-date.ts`, `src/lib/event-parse.ts` | `tests/transactions.test.ts`, `tests/event-parse.test.ts`, `tests/txn-modal.test.ts`, `tests/quick-event.test.ts`, `e2e/mobile-flows.spec.ts` |
| [반복 거래·분류별 예산](#반복-거래분류별-예산연간-분석) | `/dashboard/txns?tab=budget`, `?tab=auto` | `src/lib/ledger-rules.ts`, `src/lib/budget-status.ts`, `src/data/LedgerProvider.tsx` | `tests/ledger-rules.test.ts`, `tests/txns-tabs.test.ts`, `tests/mobile-ledger-panels.test.ts`, `e2e/ledger-rules.spec.ts` |
| [자동 분류·정기결제 추천](#자동-분류정기결제-추천) | `/dashboard/txns?tab=auto` | `src/lib/ledger-automation.ts`, `src/data/useCategoryRules.ts`, `src/screens/txns/tabs/AutoTab.tsx` | `tests/ledger-automation.test.ts`, `e2e/ledger-automation.spec.ts` |
| [저축 목표](#저축-목표) | `/dashboard/txns?tab=goals` | `src/lib/savings.ts`, `src/data/useSavingsGoals.ts`, `src/screens/txns/tabs/GoalsTab.tsx` | `tests/financial-goals.test.ts`, `e2e/financial-goals.spec.ts` |
| [월간 소비 리포트](#월간-소비-리포트) | `/dashboard/txns?tab=analysis` | `src/lib/monthly-report.ts`, `src/screens/txns/reportText.ts` | `tests/monthly-report.test.ts`, `e2e/monthly-report.spec.ts` |
| [홈 예산](#홈-예산-오늘의-예산) | `/dashboard` | `src/lib/home-budget.ts`, `src/lib/budget-status.ts` | `tests/home-budget.test.ts`, `tests/budget-status.test.ts`, `tests/home-cards.test.ts`, `e2e/daily-budget.spec.ts` |
| [월급일](#월급일) | 설정 → 가계부 설정 | `src/lib/payday.ts`, `inferPayday` | `tests/home-budget.test.ts` |
| [구독](#구독) | `/dashboard/subs` | `src/lib/subscription-billing.ts`, `src/data/subscriptions.ts` | `tests/subscriptions.test.ts`, `tests/subs-model.test.ts`, `tests/subs-screen.test.ts`, `e2e/mobile-subscriptions.spec.ts` |
| [캘린더·반복 일정](#캘린더반복-일정) | `/dashboard/calendar` | `src/lib/event-occurrences.ts`, `src/lib/event-time.ts` | `tests/events.test.ts`, `tests/event-time.test.ts`, `tests/month-boundaries.test.ts`, `tests/calendar-month.test.ts`, `tests/calendar-screen.test.ts` |
| [메모](#메모) | `/dashboard/memo?id=` | `src/screens/memo/RichTextEditor.tsx`, `src/screens/memo/memoEdits.ts` | `tests/memo-edits.test.ts`, `tests/desktop-memo.test.ts`, `tests/memo-view.test.ts` |
| [홈 위젯 편집](#홈-위젯-편집) | `/dashboard` "위젯 편집" | `src/lib/home-widgets.ts`, `src/screens/home/WidgetEditor.tsx`, `src/screens/home/homeColumns.ts` | `tests/financial-goals.test.ts`, `tests/home-screen.test.ts` |
| [홈 보드](#홈-보드-스티커체크리스트데일리-로그고정-정보) | `/dashboard` | `src/screens/home/StickyNotes.tsx`, `src/data/plan/sticky-limit.ts` | `tests/sticky-limit.test.ts`, `tests/home-cards.test.ts`, `e2e/sticky-resize.spec.ts` |
| [통합 검색](#통합-검색) | ⌘K · 모바일 검색 시트 | `src/data/recordSearch.ts`, `src/hooks/useRecordSearch.ts` | `tests/record-search.test.ts`, `tests/search-overlay.test.ts`, `e2e/desktop.spec.ts` |
| [데이터 내보내기](#데이터-내보내기) | 설정 → 데이터, 거래 화면 | `src/lib/exportData.ts` | `tests/settings-export.test.ts` |
| [Pro 구독](#pro-구독) | 설정 → 계정·결제, 모바일 프로필 | `src/lib/billing/`, `src/components/billing/` | [결제 테스트](testing.md#결제-테스트) |
| [설정](#설정) | `/dashboard/settings?tab=` | `src/screens/settings/SettingsPage.tsx`, `src/screens/settings/settingsSections.ts` | `tests/settings-screen.test.ts`, `tests/preferences.test.ts`, `tests/plan-access.test.ts` |
| [계산기](#계산기) | `/dashboard/salary`, `/dashboard/loan` | `src/screens/salary/salary.ts`, `src/screens/loan/calculator.ts` | `tests/calculators.test.ts`, `tests/tools.test.ts`, `e2e/tools.spec.ts` |
| [무료 도구](#무료-도구-이미지-자르기이미지--pdf) | `/tools/crop`, `/tools/pdf` | `src/screens/tools/ImageTools.tsx`, `src/screens/tools/pdf.ts` | `tests/image-tools.test.ts`, `tests/tools.test.ts`, `e2e/tools.spec.ts` |
| [랜딩·데모](#랜딩데모) | `/` | `src/screens/landing/LandingPage.tsx`, `src/store/dataMode.ts` | `tests/landing.test.ts`, `tests/production/entry.spec.ts` |

## 모든 기능에 공통인 것

- 화면 폭이 768px 이하이거나 가로로 돌린 터치 폰이면(또는 Tweaks 의 `forceMobile`) `app/dashboard/layout.tsx` 가 라우트 내용 대신 `MobileApp` 하나를 그린다. 경로 → 모바일 탭 대응은 `src/screens/mobile/navigation.ts` 에 있다. 그래서 기능 대부분에 PC 화면과 모바일 화면이 따로 있고, 공용 로직은 `src/lib/`·`src/hooks/` 에 둔다.
- 화면은 계산(순수 함수)·상태와 저장(`use*.ts`)·그리기(props 만 받는 컴포넌트)로 나뉜다. 방법은 [프론트 규칙](frontend.md#화면을-나누는-방법).
- 화면은 `src/data/*.ts` 의 도메인 훅(`useTransactions` 등)으로만 읽고 `upsert`/`remove` 로만 쓴다. 저장소 구조는 [architecture.md](architecture.md).
- 화면 테스트는 두 가지다. 로그인·저장·결제는 가짜 서버에 붙은 `e2e/live/`, 나머지는 데모 저장소를 쓰는 `e2e/` 다. 데모 e2e 는 `playwright.config.ts` 에서 `NEXT_PUBLIC_DAYFLOW_DEMO=1` + Supabase 키 없이 데모 저장소로 돈다. RPC·트리거·RLS 경로는 둘 다 확인하지 않는다. 반복 거래 RPC, 결제 테이블, 글자 크기 제한은 `pnpm test:db` 가, 나머지는 [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) 로 사람이 확인한다.
- 화면의 "오늘"은 기기 현지 날짜다(`src/hooks/useToday.ts`, 자정과 화면 복귀 때 갱신). DB 함수 `post_due_ledger_rules` 만 `Asia/Seoul` 날짜를 쓴다.
- 플랜 한도: 스티커(무료 3·Pro 12장), 반복 거래·예산(종류별 무료 3개), 자동 분류(무료 5개), 저축 목표(무료 1개), Pro 전용 표시(연간 분석, 분류별 지출 비교, 정기결제 후보의 결제일·연간 예상액, 홈 위젯 편집). 전체 표는 [architecture.md](architecture.md#플랜으로-막힌-기능). 플랜은 `useUserPlan()` (`src/data/plan/useUserPlan.ts`) 으로 읽고, 데모 모드이거나 조회에 실패하면 무료로 본다.

## 거래 내역·분석

거래 화면은 탭 다섯 개다. PC 와 모바일이 같은 주소를 써서 링크로 바로 연다. 표는 PC 기준이다.

| 탭 | 주소 | 내용 |
| --- | --- | --- |
| 내역 | `/dashboard/txns` | 합계, 필터(유형·분류·검색), 표(12건씩), 고른 거래의 상세(메모·수정·복제·삭제). 위에 예산 초과와 정기결제 후보 알림 |
| 분석 | `?tab=analysis` | 합계, 월간 소비 리포트, 월별 추이, 분류별 지출, Pro 의 분류 비교와 연간 분석 |
| 예산 | `?tab=budget` | 이번 달 분류별 예산과 추가·수정 폼 |
| 저축 목표 | `?tab=goals` | 목표 목록과 추가·수정 폼 |
| 반복 · 자동 분류 | `?tab=auto` | 반복 거래, 정기결제 후보, 자동 분류 규칙 |

모바일은 맨 위 칩으로 같은 다섯 보기를 나눈다. 내역과 분석은 맨 위에서 고른 달을 보여 준다. 내역은 날짜별로 묶어 더 보기로 늘리고, 다 보면 앞선 달로 이어 준다. 남은 예산과 예산 초과 알림은 이번 달에만 나온다. 정기결제 후보 알림은 분석에 있다. PC 탭은 옮길 때마다 뒤로가기로 돌아오지만, 모바일 칩은 방문 기록을 쌓지 않는다. "예산 보기"·"확인하기" 링크만 쌓는다.

```mermaid
flowchart TD
  DB[("transactions<br/>금액은 항상 양수 + kind")] <--> H["useTransactions<br/>지출은 음수로 변환"]
  H --> PC["PC: summary.ts 집계"]
  H --> MO["모바일: monthlyTotals · ledgerSummary 집계"]
  PC --> P1["내역 탭 · 분석 탭"]
  MO --> M1["내역 · 분석 보기<br/>상세 시트"]
  P1 --> F["useTxnForm<br/>입력 검증 (공용)"]
  M1 --> F
  F -- "upsert" --> H
```

- 고칠 때 주의: PC 집계(`summary.ts`)와 모바일 집계(`src/data/transactions.ts` 의 `monthlyTotals`, `src/screens/mobile/tabs/ledgerSummary.ts`)는 따로 구현돼 있다. 계산을 바꾸면 양쪽을 맞춘다.

<details>
<summary>코드 위치와 규칙</summary>

- 탭: 이름과 주소는 `src/screens/txns/txnTabs.ts` 의 `TXN_TABS` 하나에 있다. 모르는 `tab` 값은 내역으로 본다. 다른 화면에서 이을 때는 `txnTabHref()` 를 쓴다. 정기결제 후보로 바로 가려면 `#payment-suggestions`(`CANDIDATES_ID`)를 붙인다.
- 화면: `src/screens/txns/TxnsPage.tsx`(조립), `src/screens/txns/useTxnsPage.ts`(달·필터·쪽·고른 거래와 저장. 탭을 옮겨도 남는다), 내역 `src/screens/txns/TxnList.tsx`·`src/screens/txns/TxnFilters.tsx`·`src/screens/txns/TxnDetail.tsx`, 분석 `src/screens/txns/TxnsAnalysis.tsx`, 나머지 `src/screens/txns/tabs/`. 알림 줄은 `src/screens/txns/LedgerNotices.tsx`. 입력 모달 `src/screens/ledger/TxnModal.tsx`(`TxnModalQuick`·`TxnModalForm`)는 `app/dashboard/layout.tsx` 의 `TransactionDialog` 가 띄운다. 모바일은 `src/screens/mobile/tabs/Ledger.tsx`(조립)와 `src/screens/mobile/tabs/ledger/`(`HistoryView`·`AnalysisView`·`BudgetView`·`GoalsView`·`AutoView`, 보기 주소 `useLedgerView`, 내역의 필터와 달 `useLedgerHistory`), `src/screens/mobile/sheets/txn/TxnForm.tsx`, `src/screens/mobile/sheets/TxnDetailSheet.tsx`.
- 로직: `src/screens/txns/summary.ts` 의 `createTransactionIndex` (월 버킷·필터·추이를 캐시한다), 쪽 나누기와 표의 줄 `src/screens/txns/txnRows.ts`(`PAGE_SIZE` 12), 폼 검증 `src/hooks/useTxnForm.ts` (PC·모바일 공용).
- 데이터: `useTransactions()` (`src/data/transactions.ts`) → `transactions` 테이블, 매퍼 `src/data/source/mappers/transactions.ts`.
- 규칙: 도메인 `amount` 는 지출이 음수이고, DB `amount` 는 항상 양수에 `kind` 로 방향을 나눈다. 결제수단(`pay`)은 `accounts(name)` 조인으로 읽히지만 저장할 길이 없어 표·필터·상세·모바일 목록 어디에도 보이지 않는다. `/dashboard/ledger` 는 `/dashboard/txns` 로 redirect 한다.

</details>

## 거래 가져오기

은행 거래 내역을 붙여넣거나 TXT·CSV·TSV 파일(최대 1MB·500건)을 올린다. 미리보기에서 중복·이체를 확인하고 골라 저장한다. 결과 창을 닫기 전까지는 "가져오기 되돌리기"로 이번에 넣은 거래만 지울 수 있다.

```mermaid
flowchart TD
  F["파일 또는 붙여넣기"] --> R["parseWoori<br/>행마다 거래로 변환"]
  R --> D{{"저장된 거래나 앞 행과<br/>날짜·시각·금액이 같나?"}}
  D -- "예" --> X["중복: 기본 제외"]
  D -- "아니오" --> T{{"이체로 보이나?"}}
  T -- "아니오" --> O["기본 포함"]
  T -- "예" --> B{{"요금 자동이체이거나<br/>같은 상대·같은 금액 이력이 있나?"}}
  B -- "예" --> O
  B -- "아니오" --> X2["이체: 기본 제외"]
  X --> V["미리보기에서 사용자가 최종 선택"]
  X2 --> V
  O --> V
  V --> S["importMany 로 한 번에 저장"]
  S --> UN["결과 창에서 되돌리기 가능"]
```

- 고칠 때 주의: 은행 형식을 추가할 때는 `headerColumns` 의 열 이름 목록부터 본다. 헤더 없는 CSV 는 천 단위 쉼표와 구분자를 구별할 수 없어 일부러 거부한다. 새 규칙마다 `tests/woori-import.test.ts` 에 실제 형식 한 줄을 추가한다. 은행 원문(`source`)은 미리보기에만 쓰고 저장하지 않는다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/txns/TransactionImport.tsx` (단계 전환: `ImportPaste` → `ImportPreview` → `ImportResult`). 미리보기는 확인이 필요한 거래(`ImportReviewList`: 중복·이체·자동이체·현금 묶음, 한 종류가 8건 이상이면 앞 5건만 펼침)와 그대로 가져올 거래(`ImportRegularList`: 달마다 접는 목록)로 나뉜다. 묶음 계산은 `src/screens/txns/importPreviewRows.ts`, 접고 거르는 상태는 `src/screens/txns/useImportPreview.ts`. `src/screens/txns/LazyTransactionImport.tsx` 로 지연 로딩하며, 모바일 내역 보기도 같은 컴포넌트를 쓴다.
- 흐름: `src/hooks/useTransactionImport.ts` → `readStatement` (UTF-8 → EUC-KR 순으로 시도, BOM 이면 UTF-16) → `reviewStatement` → `importSummary` → `repo.importMany` / `repo.undoImport`.
- 파서: `src/lib/woori-import.ts` 의 `parseWoori`. 구분자는 `|`·탭·쉼표이고, 열 이름 동의어는 `headerColumns` 에 있다. 출금·입금 두 열 또는 부호 있는 금액 한 열을 읽는다. 잔액·취급기관 열은 읽지 않는다.
- 저장: `src/data/source/transaction-import.ts` (UUID 검증, 500건 제한, 스토어 병합), `src/data/source/supabase.ts` 의 `importMany` (insert 한 번)와 `undoImport` (100개씩 delete). 되돌리기에 쓰려고 **가져오기만 예외로 클라이언트가 UUID 를 만들어 보낸다**.
- 규칙: 중복은 날짜·시각·금액이 같은 거래다(`fingerprint`). 저장된 거래 하나는 한 행과만 짝짓는다. 이체 의심과 중복은 기본으로 빼고, 요금 자동이체(`transferType: "bill"`)는 포함한다. 카드대금·저축 자동이체와 현금 입출금은 뺀다. 같은 상대에게 같은 금액을 보낸 이전 거래가 있으면 용도와 분류를 채운다(`previousPurposes`). [자동 분류](#자동-분류정기결제-추천) 규칙이 맞으면 그 분류가 가장 먼저 적용된다(`reviewStatement` 의 세 번째 인자). 선택한 행 중 거래명이 빈 행이 있으면 저장을 막는다.

</details>

## 빠른 기록·자연어 파싱

"어제 택시 1.2만", "내일 3시 회의" 같은 한 줄을 거래·일정으로 바꾼다. 거래 입력에는 자주 쓰는 기록(최근 90일에 2회 이상, 최대 4개) 칩이 뜬다.

```mermaid
flowchart TD
  T["한 줄 입력"] --> K{{"어느 화면인가?"}}
  K -- "거래" --> A["parseQuickTxn"]
  K -- "일정" --> E["parseEvent"]
  A --> A1["금액: 가장 큰 숫자"]
  A --> A2["날짜: 어제, 3/2 등"]
  A --> A3["분류: 이력 → 단서 → 기본값"]
  E --> E1["카테고리 → 반복 → 날짜<br/>→ 종일 → 시간 순으로 떼어 냄"]
  E1 --> E2["남은 글자가 제목"]
  A1 --> F["폼에 채워 확인 후 저장"]
  A2 --> F
  A3 --> F
  E2 --> F
```

**일정의 "7시" 를 오전·오후로 정하는 순서** (`event-parse.ts` 의 `to24Hour`)

```mermaid
flowchart TD
  A{{"오전·오후를<br/>적었나?"}} -- "예" --> A1["적은 대로"]
  A -- "아니오" --> B{{"시각 앞이나 제목에<br/>때를 알려 주는 말이 있나?"}}
  B -- "새벽 · 아침 · 기상" --> B1["오전"]
  B -- "저녁 · 밤 · 회식 · 퇴근" --> B2["오후<br/>밤 1~3시, 밤·저녁 12시는<br/>다음 날"]
  B -- "없음" --> C["1~6시는 오후<br/>7~12시는 적은 그대로"]
```

- 고칠 때 주의: 정규식 하나를 PC·모바일과 가져오기 분류 추정(`statementCategory`)이 함께 쓴다. `CAT_HINTS` 를 넓히면 `tests/transactions.test.ts` 의 오인 사례(청약·예약의 "약" 등)를 다시 돌린다.

<details>
<summary>코드 위치와 규칙</summary>

- 거래: `src/lib/txn-parse.ts` 의 `parseQuickTxn`. 금액은 `8천`·`4.5k`·`3만5천`·`12000원` 을 읽고, 숫자가 여럿이면 가장 큰 값을 쓴다. 영문 바로 뒤 숫자(`GS25`)는 상호로 본다. 날짜는 `src/lib/quick-txn-date.ts` (오늘·어제·그제·그저께·내일·모레, `3월 2일`, `3/2`, `2025-12-31`). 분류 학습은 `src/lib/category-history.ts` (같은 거래명에 쓴 분류가 하나뿐일 때만), 상태는 `src/hooks/useQuickTxn.ts`. 모바일에서 해석 결과를 눌러 고친 분류·날짜는 `applyQuickFix` 가 얹는다. 글을 더 적어 해석이 달라지면 고친 값은 버린다.
- 일정: `src/lib/event-parse.ts` 의 `parseEvent`. 카테고리 → 반복(매일·매주·매월) → 날짜(내일·모레·`5/15`·`다음 주 금요일`·`금요일`) → 종일 → 시간 순으로 토큰을 지우고, 남은 글자를 제목으로 쓴다.
- 화면: PC 는 `src/screens/ledger/TxnModalQuick.tsx`(상태 `useQuickEntry`, 저장할 수 있는지 `quickEntry.ts`), `src/screens/calendar/EventQuick.tsx`(계산 `quickEvent.ts`). 모바일은 `src/screens/mobile/sheets/AddTxnSheet.tsx`, `src/screens/mobile/sheets/AddEventSheet.tsx`. 홈 상단 입력(`Topbar` 의 `onQuickEntry`)은 거래 모달에 글을 넘긴다.
- 분류 목록: `OUT_CATS`·`IN_CATS` 는 입력 폼, 가져오기, 반복 거래가 함께 쓴다. 단서가 없으면 지출은 `기타`, 수입은 `월급` 이다(`fallbackCat`). 상호에도 흔한 `카페`·`외식`·`식비` 는 자리를 가려 읽는다(`NAMED_CATS`). "야외식당"은 외식이 아니고 "외식비"는 식비가 아니라 외식이다. 이미 쓰는 분류는 `catsWith` 가 기본 목록 뒤에 붙인다.
- 규칙: 금액이 0 이면 저장할 수 없다. 금액 상한은 `txnAmountError` (12자리, DB `numeric(14,2)`)에 있다. 날짜가 둘이거나 달력에 없는 날이면 `dateError` 다. 일정은 "3시"·"15:30" 같은 시·분 표기가 있어야 시간으로 읽고, 없으면 오후 2시가 기본이다. 13시 이상이나 `03:00` 처럼 0 을 붙인 시각은 24시간 표기로 본다. "3시간"은 걸리는 시간이라 시각이 아니다. 한 주는 월요일에 시작하고 "이번 주·다음 주·다다음 주"를 읽는다. 요일은 "요"가 붙어야 읽는다("월급"의 "월"을 요일로 오인하지 않게). 이미 지난 `M/D` 는 내년으로 넘긴다.

</details>

## 반복 거래·분류별 예산·연간 분석

예산 탭, 반복 · 자동 분류 탭, 분석 탭에 나뉘어 있다. 반복 거래는 매월 지정일에 거래를 자동 기록한다. 분류별 예산은 이번 달 지출이 예산을 넘으면 초과액을 알리고, 85%부터 "거의 다 썼어요" 배지를 붙인다. 연간 분석은 월별 수입·지출을 보여 준다(Pro).

```mermaid
flowchart TD
  S["대시보드 진입 · 날짜 변경<br/>플랜 변경 · 규칙 변경"] --> P["LedgerProvider"]
  P --> M{{"데모 모드인가?"}}
  M -- "아니오" --> R["RPC post_due_ledger_rules<br/>(서울 날짜)"]
  M -- "예" --> D["postDemoRules<br/>(메모리)"]
  R --> L{{"무료이고<br/>4번째 이후 규칙인가?"}}
  D --> L
  L -- "예" --> W["멈춰 둠<br/>한도 안에 들면 이어서"]
  L -- "아니오" --> T["밀린 거래를 한 번에 기록"]
  T --> V["거래 목록 갱신"]
```

- 고칠 때 주의: 같은 규칙이 라이브는 RPC, 데모는 `postDemoRules` 로 두 번 구현돼 있다. 한쪽을 바꾸면 다른 쪽과 `tests/ledger-rules.test.ts`(데모)·`tests/db/ledger-rules.test.sql`(RPC)도 함께 고친다. e2e 는 데모 경로만 탄다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: PC 는 `src/screens/txns/tabs/BudgetTab.tsx`(`BudgetList`·`BudgetForm`), `src/screens/txns/tabs/AutoTab.tsx`(`RepeatCard`·`RepeatForm`), `src/screens/txns/AnnualReport.tsx`. 모바일은 `src/screens/mobile/tabs/ledger/` 의 `BudgetView`·`AutoView`·`DeepAnalysis` 이고 폼은 `InlineForms`, 여닫기와 포커스는 `useInlineForm`. 계산과 저장은 `src/screens/txns/useBudgetRows.ts`·`useRuleForm.ts`·`useAnnualReport.ts` 를 함께 쓴다.
- 실행: `src/data/LedgerProvider.tsx` 의 `useLedgerRules()`. `app/dashboard/layout.tsx` 가 PC·모바일 모두를 감싸므로, **대시보드 어느 화면에 들어와도** 마운트될 때, 날짜가 바뀔 때, 플랜이 바뀔 때, 규칙을 바꾼 뒤에 밀린 거래를 처리한다(라이브는 RPC, 데모는 `postDemoRules`).
- 로직: `src/lib/ledger-rules.ts` (`dueDate` 말일 보정, `firstMonth`, 데모용 `postDemoRules`, `spendingByCategory`, `budgetRows`, `overBudgets`, `repeatRows`, `annualTotals`). 예산 상태는 `src/lib/budget-status.ts` 의 `budgetUsage`. 예산에 딱 맞게 쓴 것은 초과로 알리지 않는다.
- DB: `supabase/migrations/0016_ledger_rules.sql` — `ledger_rules` 테이블, `check_ledger_quota` 트리거. RPC `post_due_ledger_rules()` 는 `supabase/migrations/0021_ledger_rules_limit.sql` 이 최신이다. 자세한 내용은 [database.md](database.md#post_due_ledger_rules).
- 규칙: 지정일이 없는 달은 말일에 기록한다. 같은 날·같은 방향·같은 금액·같은 거래명(대소문자·앞뒤 공백 무시)의 거래가 있으면 건너뛴다. 처리한 달은 `next_month` 로 넘기므로 사용자가 지운 자동 거래는 다시 생기지 않는다. 규칙을 지워도 이미 만든 거래는 남는다. 수정은 금액만 된다(컬럼 grant 도 `amount`·`next_month` 만 연다).
- 무료 한도: 반복(수입+지출)과 예산이 각각 3개다. 클라이언트 `FREE_RULES`, 트리거의 `> 3`, RPC 의 `position_no<=3` 세 곳이 같은 값이어야 한다. 반복 거래는 만든 순서로 앞 3개만 기록한다. 넘은 규칙은 지우지 않고 멈춰 두며, 다시 Pro 가 되거나 앞 규칙을 지우면 밀린 달을 한꺼번에 기록한다.

</details>

## 자동 분류·정기결제 추천

자동 분류는 상대방(없으면 거래명)과 입출금 방향별로 분류를 저장해 두고 거래를 가져올 때 적용한다. 정기결제 추천은 최근 거래에서 매달 같은 금액이 나간 지출을 찾아 구독이나 반복 거래로 등록하게 한다.

**가져온 거래의 분류를 정하는 순서** (`reviewStatement`)

```mermaid
flowchart LR
  A{{"자동 분류<br/>규칙이 맞나?"}} -- "예" --> A1["규칙의 분류"]
  A -- "아니오" --> B{{"같은 상대·같은<br/>금액 이력?"}}
  B -- "예" --> B1["이전 거래의 분류"]
  B -- "아니오" --> C{{"같은 거래명<br/>이력? (일반 행)"}}
  C -- "예" --> C1["그 이름의 분류"]
  C -- "아니오" --> D1["파서가 정한 기본 분류"]
```

**정기결제 후보를 고르는 기준** (`detectPayments`)

```mermaid
flowchart TD
  A["최근 3개월 안팎의 지출"] --> B{{"이체·일반어·마스킹 이름이거나<br/>이미 등록한 이름인가?"}}
  B -- "예" --> X["후보 아님"]
  B -- "아니오" --> C{{"3개월 연속, 매달 정확히 1번<br/>같은 금액·같은 상대인가?"}}
  C -- "아니오" --> X
  C -- "예" --> D{{"결제일 차이가<br/>3일 이내인가?"}}
  D -- "아니오" --> X
  D -- "예" --> E{{"이번 달 결제일이 지났는데<br/>기록이 없나?"}}
  E -- "예" --> X
  E -- "아니오" --> O["정기결제 후보로 표시"]
```

- 고칠 때 주의: `partyName` 은 클라 판정과 DB `check` 제약(소문자·`btrim`·마스킹 문자 금지)이 같은 규칙이어야 한다. 한쪽만 바꾸면 저장이 거부된다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: PC 는 반복 · 자동 분류 탭의 `src/screens/txns/tabs/CategoryRulesCard.tsx`(규칙)와 `src/screens/txns/tabs/CandidateCard.tsx`(정기결제 후보). 후보가 있으면 PC 는 내역 탭, 모바일은 분석 보기에 "확인하기" 알림이 뜬다. 모바일은 `src/screens/mobile/tabs/ledger/AutoView.tsx`(`CategoryRuleList`·`CandidateList`). 상태와 저장은 `src/screens/txns/useCategoryForm.ts`·`usePaymentCandidates.ts` 를 함께 쓴다. 가져오기 미리보기(`src/screens/txns/ImportPreview.tsx`)에서 분류를 바꾸면 "… · 다음부터 …로 분류" 버튼으로 바로 규칙을 저장한다.
- 데이터: `src/data/useCategoryRules.ts` 가 `category_rules`(0017)를 Supabase 로 직접 읽고 쓴다(데모는 메모리). `LedgerProvider` 가 이 훅을 불러 `useLedgerRules().categories` 로 내준다.
- 로직: `src/lib/ledger-automation.ts` — `partyName`(소문자·공백 정리, 마스킹 문자나 "이체"·"카드" 같은 일반어는 빈 값), `categoryKey`(`방향:이름`), `detectPayments`.
- 적용: `src/lib/transaction-import.ts` 의 `reviewStatement` 가 상대방을 먼저 보고, 상대방이 없으면 일반 거래와 요금 자동이체만 거래명을 쓴다. 이름이 정확히 같아야 적용한다. 규칙은 다음 가져오기부터 반영되고, 가져오기를 되돌려도 저장한 규칙은 남는다.

- 정기결제 판정(`detectPayments`): 최근 3개월 연속 월 1회, 같은 거래명·상대방·금액, 결제일 차이 3일 이내인 지출만 후보다. 이체, 이미 반복 거래나 구독으로 등록한 이름은 뺀다. "넷플릭스"와 "NETFLIX" 같은 한글·영문 표기는 같은 이름으로 본다(`SPELLINGS`). 이름이 일부만 겹치면 매월 금액까지 같을 때만 뺀다. 구독으로 등록할 때의 분류는 `subscriptionCategory` 가 이름으로 고른다. 결제일은 세 날짜의 중앙값이고 모두 말일이면 31일(말일)로 본다. 반복 거래로 등록하면 마지막 결제 다음 달부터 시작한다.
- 무료 한도: 자동 분류는 먼저 등록한 5개만 적용한다(`FREE_CATEGORIES`, 트리거 `check_category_rule_limit` 의 `> 5`). 두 값이 같아야 한다.

</details>

## 저축 목표

목표 금액·모은 금액·목표일을 적으면 진행률과 매월 필요한 금액을 보여 준다. 모은 금액은 사용자가 직접 고치며 거래나 계좌 잔액과 연결되지 않는다.

```mermaid
flowchart LR
  A["목표 금액"] --> L["남은 금액"]
  B["모은 금액<br/>(직접 입력)"] -- "빼기" --> L
  L --> R["매월 필요한 금액<br/>(올림)"]
  C["이번 달부터<br/>목표 달까지 개월 수"] -- "나누기" --> R
```

<details>
<summary>코드 위치와 규칙</summary>

- 화면: PC 는 `src/screens/txns/tabs/GoalsTab.tsx`(`GoalList`·`GoalForm`), 모바일은 `src/screens/mobile/tabs/ledger/GoalsView.tsx`(`GoalList`). 상태와 저장은 `src/screens/txns/useGoalForm.ts` 를 함께 쓴다. 데이터: `src/data/useSavingsGoals.ts` 가 `savings_goals`(0018)를 Supabase 로 직접 읽고 쓴다(데모는 메모리).
- 로직: `src/lib/savings.ts` 의 `savingsProgress` — 매월 필요액은 남은 금액을 이번 달부터 목표 달까지의 개월 수로 나눠 올림한다. 목표일이 지났으면 개월 수 0, 필요액 `null`. 목록의 상태(진행 중·달성·기한 지남·보관)는 `goalRows`.
- 무료 한도: 목표 1개. 클라는 `FREE_GOALS`(`src/lib/savings.ts`)로, DB 는 `check_savings_limit` 트리거로 막는다. 무료로 바뀌면 첫 목표만 고칠 수 있고 나머지는 목록에 남는다.

</details>

## 월간 소비 리포트

"N월 소비 리포트" 카드다. 지난달(이번 달이면 지난달 같은 기간)보다 얼마나 더·덜 썼는지, 가장 많이 늘어난 분류, 무지출 일수, 구독 지출 비중, 월말 예상 수지를 보여 준다.

```mermaid
flowchart TD
  A["고른 달의 거래"] --> B{{"미래 달이거나<br/>기록이 없나?"}}
  B -- "예" --> X["카드 숨김"]
  B -- "아니오" --> C{{"이번 달인가?"}}
  C -- "예" --> D["지난달 같은 기간과 비교"]
  C -- "아니오" --> E["지난달 전체와 비교"]
  D --> F["증감 · 가장 늘어난 분류<br/>무지출 일수 · 구독 비중 · 예상 수지"]
  E --> F
  F --> G{{"Pro 인가?"}}
  G -- "예" --> H["분류별 비교표 · 절약 가능액"]
  G -- "아니오" --> I["안내 문구"]
```

- 고칠 때 주의: 분류 이름에 기대는 지표다. `OUT_CATS` 의 `구독` 이름을 바꾸면 구독 비중이 늘 0 이 되고, 카페·쇼핑·여가·외식 이름을 바꾸면 절약 가능액이 0 이 된다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: PC 는 분석 탭(`src/screens/txns/TxnsAnalysis.tsx`)의 `ReportCard` 가 고른 달을, 모바일은 분석 보기(`src/screens/mobile/tabs/ledger/AnalysisView.tsx`)의 `ReportCard` 도 고른 달을 보여 준다. 문장은 `src/screens/txns/reportText.ts` 를 함께 쓴다.
- 로직: `src/lib/monthly-report.ts` 의 `monthlyReport(rows, month, today)`. 미래 달이거나 그 달 기록이 없으면 `null` 을 돌려주고 카드를 숨긴다.
- 규칙: 이번 달이면 오늘 이후 일자의 거래를 두 달 모두에서 뺀다. 구독 비중은 분류 이름이 정확히 `구독` 인 지출만 센다(구독 화면 데이터와 무관). 예상 수지는 현재 수입에서 일평균 지출 × 그 달 일수를 뺀 값이다.
- Pro: 분류별 전월·당월 지출과 증감 표(`comparison`)와 절약 가능액(`potential`)을 보여 준다. 절약 가능액은 전월에도 지출이 있던 카페·쇼핑·여가·외식 분류의 증가분 합이다(가정치). PC 는 `SpendingComparison`, 모바일은 `DeepAnalysis` 가 보여 준다. 무료는 연간 분석까지 묶은 안내(PC `DeepAnalysisCard`, 모바일 `ProTeaser`)를 본다. 플랜을 확인하는 중이거나 확인하지 못했으면 둘 다 그리지 않는다(`src/screens/txns/useDeepAnalysis.ts` 를 함께 쓴다).

</details>

## 홈 예산 (오늘의 예산)

홈 1행 예산 카드다. 이번 달 급여로 잡은 예산, 지출, 남은 돈, 사용률, 다음 월급일 D-day, "오늘의 예산"(하루에 쓸 수 있는 금액)과 빼 둔 예정 구독료를 보여 준다.

```mermaid
flowchart LR
  I["이번 달 급여 입금 합<br/>(예산)"] --> R["남은 돈"]
  E["이번 달 지출"] -- "빼기" --> R
  R --> T["오늘의 예산"]
  S["급여일 전까지 나갈<br/>구독료 (기록된 것은 제외)"] -- "빼기" --> T
  D["다음 급여일까지<br/>남은 일수"] -- "나누기" --> T
```

- 고칠 때 주의: 구독 결제일은 `nextBillingDate` 를 그대로 쓴다. 구독 규칙을 바꾸면 `tests/home-budget.test.ts` 도 깨질 수 있다. 홈의 고정비, PC·모바일 구독 화면의 합계는 모두 `monthlyTotal` 하나를 쓴다(연 결제는 12로 나눈 월 환산, 일시정지는 뺌). 막대의 "오늘" 표시는 이번 달 경과율(`src/lib/month-progress.ts`)이다.

<details>
<summary>코드 위치와 규칙</summary>

- 로직: `src/lib/home-budget.ts` 의 `computeHomeBudget(txns, subs, now, paydaySetting)`.
- 화면: `src/screens/home/HomePage.tsx`(값은 `useHomeData`), `src/screens/home/BudgetHero.tsx`, `src/screens/home/Upcoming.tsx` (다가오는 일정·구독·월급일, 계산 `upcomingItems.ts` 는 모바일 홈도 쓴다). 모바일은 `src/screens/mobile/tabs/home/BudgetCard.tsx`, `src/screens/mobile/tabs/home/UpcomingCard.tsx` 와 `src/screens/mobile/shared/budget.ts` 의 `useMonthBudget`, `paydayBadge`.
- 규칙: 예산은 이번 달 오늘까지의 급여 입금 합(`inferPayday`)이다. 급여 기록이 없으면 기본값을 꾸며 넣지 않고 `noIncome` 톤을 쓴다. 오늘의 예산은 (남은 돈 − 다음 급여일 전날까지 결제될 활성 구독료) ÷ 남은 일수이고, 음수면 0 이다. 이번 달 지출로 이미 기록한 결제(같은 날짜·이름·금액)는 예정액에서 한 건만 뺀다(`pendingBills`). 상태는 거래의 분류별 예산과 같은 `budgetUsage`(`src/lib/budget-status.ts`)로 정한다. 85%부터 `tight`("예산이 얼마 안 남았어요"), 쓴 돈이 예산 이상이면 `over` 다. 돈이 조금이라도 남았으면 반올림해 100%로 보여도 `over` 가 아니다.

</details>

## 월급일

설정 → 가계부 설정의 "월급일"에서 고른다(급여 입금 기록으로 추정 / 매월 고정일 / 매월 말일 / 매월 1일). 홈 D-day 와 오늘의 예산의 기준이 된다.

```mermaid
flowchart TD
  A{{"설정에서<br/>월급일을 정했나?"}}
  A -- "고정일·말일·1일" --> B["그 날짜"]
  A -- "기록으로 추정" --> C{{"급여 입금<br/>기록이 있나?"}}
  C -- "있음" --> D["가장 최근 급여의 날짜"]
  C -- "없음" --> E["이번 달 말일까지로 계산<br/>배지는 '월말까지'"]
  B --> F["그 달에 없는 날이면 말일로"]
  D --> F
```

- 고칠 때 주의: 입력 폼의 수입 분류는 `월급`, DB 기본 분류와 예전 데이터는 `급여` 다. 둘 다 인정해야 한다. 주말·공휴일 보정은 아직 없다(설정에는 "준비중"으로만 보인다).

<details>
<summary>코드 위치와 규칙</summary>

- 값: `Tweaks.paydayType`, `Tweaks.payday` (`src/types.ts`). 화면은 `src/screens/settings/sections/PaydayCard.tsx`(상태 `usePaydayForm`), 모바일은 `src/screens/mobile/tabs/menu/MenuView.tsx`(값 변환 `payday.ts`). 환경설정은 `profiles.preferences` 로 기기 간 동기화된다(`src/data/preferences.ts`).
- 로직: `src/lib/payday.ts` 의 `preferredPayday`. 말일은 31 을 돌려주고, 쓰는 쪽이 `dateInMonth` (`src/lib/home-budget.ts`)로 그 달 말일에 맞춘다.
- 급여 판별: `inferPayday` (`src/data/transactions.ts`). `payday` 플래그가 있으면 그 값, 없으면 수입이면서 거래명에 `월급`·`급여` 가 있거나 분류가 `월급`·`급여` 인 거래다.
- 추정: 설정이 없으면 가장 최근 급여 입금(미래 날짜 제외)의 "일"을 쓴다. 그것도 없으면 이번 달 말일까지로 계산하고 배지는 "월말까지"로 바뀐다.

</details>

## 구독

다음 결제와 앞으로 7일, 월 환산 합계, 구독 표(결제일·금액·이름순), 추가·수정 모달, 일시정지가 있다. 알림을 켜면 홈에 3일 안에 결제될 구독 카드가 뜬다.

```mermaid
flowchart TD
  A{{"결제 주기"}}
  A -- "월" --> B{{"그 달에<br/>결제일이 있나?"}}
  B -- "있음" --> C["그 날 결제"]
  B -- "없음 (31일 등)" --> D["그 달은 건너뜀"]
  A -- "연" --> E{{"2월 29일인데<br/>평년인가?"}}
  E -- "예" --> F["2월 28일"]
  E -- "아니오" --> C
```

**없는 날짜를 다루는 방식은 기능마다 다르다**

```mermaid
flowchart LR
  Q["매월 31일인데<br/>그 달이 30일까지면?"]
  Q --> A["반복 거래 · 월급일"] --> A1["말일로 당김"]
  Q --> B["구독 · 반복 일정"] --> B1["건너뜀"]
```

- 고칠 때 주의: 구독은 거래를 만들지 않는다(자동 기록은 반복 거래 기능이다). 결제 알림은 앱 안 카드뿐이고 푸시·메일은 없다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/subs/SubsPage.tsx` → `src/screens/subs/SubsView.tsx`(`SubsOverview`·`SubsTable`), 계산 `src/screens/subs/subsModel.ts`. 입력창은 `src/screens/subs/SubFormModal.tsx` → `SubFormDialog`(상태 `useSubForm`). 모바일은 `src/screens/mobile/screens/Subscriptions.tsx`(계산 `subscriptions/subsView.ts`), `src/screens/mobile/sheets/AddSubSheet.tsx`. 알림 카드는 `src/components/BillingReminders.tsx`.
- 데이터: `useSubscriptions()` (`src/data/subscriptions.ts`) → `subscriptions` 테이블, 매퍼 `src/data/source/mappers/subscriptions.ts`.
- 로직: `src/lib/subscription-billing.ts` — `billingRule`, `formatBillingRule` ("매월 7일" / "매년 3월 15일"), `billingAnchor`, `nextBillingDate`, `billingReminders`. 폼 상태는 `src/hooks/useSubscriptionBilling.ts`, 금액 입력은 `src/hooks/useSubscriptionPrice.ts`.
- 규칙: `day` 는 1~31 이고, 연 결제의 월은 `next` ("MM.DD")에 담는다. DB `next_billing_at` 은 실제 다음 결제일이 아니라 **2000년 기준 날짜**다(`billingAnchor`, 월간은 `2000-01-DD`). 월·일만 의미가 있다. 상태는 `active | paused` 뿐이고(해지 = 삭제), 색은 카테고리를 따른다. DB `cycle` 의 `weekly` 는 도메인에 없어 `월` 로 읽힌다.
- 규칙: 월 결제일이 없는 달은 **건너뛴다**. 연 결제 2월 29일은 평년에 28일로 맞춘다. 반복 거래·월급일의 "말일 보정"과 다르지만, 화면 안내 문구가 각각 그렇게 약속하므로 한쪽에 맞춰 통일하지 않는다.

</details>

## 캘린더·반복 일정

월 달력(그 달이 걸친 4~6주, `src/screens/calendar/monthGrid.ts`), 선택한 날의 일정 목록, 일정 추가·수정 모달(한 줄 입력 + 폼)이 있다. 홈의 미니 달력과 "다가오는 일"에도 같은 일정이 나온다.

```mermaid
flowchart LR
  DB[("calendar_events<br/>반복도 한 행")] --> M["매퍼<br/>현지 날짜·시각으로 변환"]
  M --> X["expandEvents<br/>보이는 기간만 펼침"]
  X --> C["캘린더"]
  X --> H["홈 미니 달력<br/>다가오는 일"]
  C -- "수정·삭제는<br/>전체 회차에 적용" --> DB
```

- **여러 날 일정**: PC 달력에서 마우스로 날짜를 끌면 그 기간이 채워진 폼이 열린다(`useDateDrag.ts`). 모바일과 키보드는 "하루 종일"을 켜고 끝 날짜를 고른다. 종일 일정만 이어지고 반복과 함께 쓰지 않는다. 마지막 날은 `endDate`, DB 는 그날 0시를 `ends_at` 에 담는다. 계산은 `src/lib/event-span.ts` 하나를 쓴다.

- 구글 캘린더를 연결하면 구글 일정도 캘린더와 "다가오는 일"에 나온다. 저장하지 않고, 누르면 구글 캘린더가 열린다. 미니 달력·검색·내보내기에는 나오지 않는다. [구글 캘린더 연동](google-calendar.md)

- 고칠 때 주의: `starts_at`·`ends_at` 은 timestamptz 다. 문자열을 잘라 날짜를 읽지 말고 매퍼처럼 `toLocalYmd`·`toLocalHm` 으로 바꾼다. `expandEvents` 는 UTC 자정 기준으로 날짜만 센다(일광 절약 시간 대응, `tests/month-boundaries.test.ts`). `alarm` 컬럼은 보내는 기능이 없어 폼에서 받지 않고, 기존 값만 그대로 둔다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/calendar/CalendarPage.tsx` → `src/screens/calendar/CalendarView.tsx`(`MonthCard`·`DayCard`), 상태 `useCalendar.ts`, 달력 칸 계산 `calendarMonth.ts`. 모달은 `src/screens/calendar/EventModal.tsx`(`EventQuick`·`EventForm`). 홈은 `src/screens/home/MiniCalendar.tsx`, `src/screens/home/Upcoming.tsx`. 모바일은 `src/screens/mobile/tabs/Calendar.tsx`(`calendar/monthEvents.ts`), `src/screens/mobile/sheets/AddEventSheet.tsx`(`event/`).
- 색: `eventColor(event)`(`src/lib/categories.ts`)로 고른다. 예전 행의 `color` 를 화면에서 직접 읽지 않는다.
- 데이터: `useEvents()` (`src/data/events.ts`) → `calendar_events` 테이블, 매퍼 `src/data/source/mappers/events.ts`.
- 로직: `src/lib/event-occurrences.ts` 의 `expandEvents(events, from, to)` 가 반복 일정을 보이는 범위에서만 펼친다. `src/lib/event-time.ts` 의 `moveEventEnd` 는 시작을 옮겨도 같은 날 안에서 길이를 유지한다. 시간 검증은 `eventTimeError` (`src/lib/event-parse.ts`).
- 규칙: 반복 일정은 시작일 한 행(`recurrence_rule` = `매일`·`매주`·`매월`)으로 저장한다. 종료일·예외일이 없어 한 회차만 고치거나 지울 수 없다(수정·삭제는 전체에 적용). 매월 31일 일정은 31일이 없는 달을 건너뛴다. 시간 없는 일정은 `00:00` + 종료 없음으로 저장했다가 "시간 없음"으로 되살린다. 종일 일정은 `00:00` 고정이다.

</details>

## 메모

폴더(업무·개인·공부 · 독서)와 즐겨찾기로 나눈 메모 목록, TipTap 서식 편집기(할 일 목록·이미지·글자 수), 태그, 자동 저장, 빠른 검색, `?id=` 바로가기 주소, 읽기 전용 공유 링크가 있다.

```mermaid
flowchart TD
  A["본문 입력"] -- "멈추고 800ms 뒤" --> Q["저장 대기열<br/>(순서대로 전송)"]
  B["제목 입력"] -- "Enter 또는 포커스 이동" --> Q
  C["화면 이동 · 탭 숨김"] -- "남은 입력까지 즉시" --> Q
  Q --> S[("notes")]
  S --> V["화면 = 서버 값<br/>+ 제출한 변경 + 아직 안 보낸 입력"]
```

**공유**: 메모 동작 줄의 "공유"에서 켜면 `/m/<주소>` 로 누구나 로그인 없이 읽는다. 무료이고 데모에서는 쓸 수 없다.

```mermaid
flowchart LR
  O["메모 주인이 공유를 켬"] --> T[("note_shares<br/>DB 가 주소를 만듦")]
  V["받은 사람<br/>/m/주소"] --> F["get_shared_note()"]
  T --> F
  F -- "맞는 주소" --> R["제목 · 본문 · 마지막 수정일"]
  F -- "꺼짐 · 삭제 · 틀린 주소" --> N["404 열 수 없는 링크예요"]
```

- 메모를 고치면 받은 사람이 새로고침할 때 보인다. 끄면 바로 닫히고, 다시 켜면 새 주소가 생긴다.

- 고칠 때 주의: 늦게 끝난 저장 응답이 편집 중인 한글을 덮지 않도록, `memoEdits` 는 "제출한 변경 + 아직 안 보낸 입력"을 서버 값 위에 겹쳐 보여 준다. 이 순서를 바꾸면 `tests/memo-edits.test.ts`·`tests/desktop-memo.test.ts` 가 잡는다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/memo/MemoPage.tsx`(선택·저장 `useMemoPage.ts`), `src/screens/memo/MemoFolders.tsx`, `src/screens/memo/MemoListPane.tsx`, `src/screens/memo/MemoQuickSearch.tsx`, `src/screens/memo/MemoEditor.tsx` (지연 로딩) → `src/screens/memo/RichTextEditor.tsx`(조립. 본문 `useMemoBody.ts`, 자동 저장 `useMemoEditing.ts`). 모바일은 `src/screens/mobile/tabs/Memo.tsx`(`MemoView.tsx`), `src/screens/mobile/screens/MemoDetail.tsx`.
- 데이터: `useMemos()` (`src/data/memos.ts`) → `notes` 테이블, 매퍼 `src/data/source/mappers/memos.ts`.
- 저장: `src/screens/memo/memoEdits.ts` 의 `createMemoEdits` + `src/lib/saveQueue.ts`. 본문은 입력이 멈추고 800ms 뒤, 제목은 blur·Enter 때 커밋한다. 화면을 떠나거나 탭이 숨겨지면 `flush` 로 남은 입력까지 저장한다.
- 공유: 창 `src/screens/memo/MemoSharePanel.tsx`, 상태 `src/screens/memo/useMemoShare.ts`, 공개 화면 `app/m/[token]/page.tsx` → `src/screens/shared-memo/`, 조회 `src/lib/shared-memo.ts`(공개 키로만 묻는다). 본문은 HTML 을 그대로 넣지 않고 편집기와 같은 `memoExtensions()` 로 읽어 스크립트와 모르는 태그를 버린다. 주소는 오류 기록에서도 지운다(`src/lib/sentry-privacy.ts`). 테스트는 `tests/shared-memo.test.ts`, `e2e/live/share.spec.ts`, `tests/db/note-shares.test.sql`.
- 검색: `src/screens/memo/memoSearch.ts`. 목록 필터에서 `#태그` 는 태그와 정확히 일치해야 한다. 빠른 검색 점수는 제목 앞부분 30 · 제목 중간 20 · 태그 10 · 본문 5 다.
- 규칙: 본문은 HTML(`getHTML`)로 저장하지만 예전 메모는 markdown 일 수 있다. 본문 텍스트가 필요하면 늘 `memoPlainText` 를 쓴다. 새 메모는 실제 폴더에만 저장한다(`createMemoDraft`, 가상 폴더에서 만들면 `personal`). "휴지통"은 목록에서 숨긴 가상 폴더이고, 삭제는 영구 삭제다.

</details>

## 홈 위젯 편집

Pro 사용자는 위젯을 숨기거나 순서를 바꿔 저장한다. PC 는 홈 상단의 "위젯 편집" 버튼이 모달을 열고, 모바일은 홈 맨 아래 "홈 위젯 편집"을 누르면 그 자리에 펼쳐진다. PC 와 모바일 배치는 따로 저장되고, 무료는 기본 배치를 본다.

```mermaid
flowchart LR
  A["저장된 배치"] --> B["모르는 위젯·중복 제거"] --> C["빠진 위젯을 뒤에 추가"] --> D{{"전부<br/>숨김인가?"}}
  D -- "예" --> E["숨김 무시"]
  D -- "아니오" --> F["그대로 표시"]
```

<details>
<summary>코드 위치와 규칙</summary>

- 코드: `src/lib/home-widgets.ts`(`widgetNames`, 플랫폼별 기본 순서, `homeLayout`, `moveWidget`, `toggleWidget`), 저장한 배치 `src/screens/home/useHomeLayout.ts`, PC 편집은 `src/screens/home/WidgetEditor.tsx` 안의 홈 축소판 `WidgetBoard`(편집 중인 값과 끌기는 `useWidgetBoard.ts`), 모바일은 `src/screens/home/HomeWidgets.tsx` 안의 목록 `WidgetList`(`useWidgetDraft.ts`)다.
- PC 배치: `src/screens/home/homeColumns.ts` 가 넓은 단(예산·내 보드·최근 거래)과 좁은 단을 정하고, `HomeGrid` 가 카드 높이를 재서 단마다 따로 쌓는다. 맨 앞 위젯이 있는 단이 왼쪽이고(편집기에서 옮기거나 숨길 때는 같은 파일의 `placeInColumn`·`toggleInColumns` 가 이 자리를 지키고 `swapSides` 만 바꾼다), 창이 1180px 이하면 정한 순서대로 한 줄로 쌓는다. 위젯은 단으로 감싸지 않고 정한 순서대로 둔다. 배치가 바뀌어도 적던 글과 포커스가 남게 하려는 것이다.
- 저장: 환경설정(`usePreferences`)의 `desktopWidgets`·`mobileWidgets`. 환경설정은 `profiles.preferences` 로 동기화되므로 계정별로 남는다.
- 규칙: `homeLayout` 은 저장된 값에서 모르는 위젯과 중복을 지우고 빠진 위젯을 뒤에 붙인다. 전부 숨기면 숨김을 무시한다. 새 위젯을 추가할 때는 `widgetNames` 와 기본 순서 배열에 넣으면 기존 사용자 배치 끝에 자동으로 붙는다.

</details>

## 홈 보드: 스티커·체크리스트·데일리 로그·고정 정보

홈 "내 보드"에는 스티커(색·제목·본문, 크기 조절), 오늘의 기분과 한 줄, 고정 정보가 있고, 옆에 체크리스트가 있다. PC 상단 바에는 집중 타이머(포모도로·타이머·스톱워치)가 있다. 모바일에는 없다.

```mermaid
flowchart LR
  subgraph 화면
    S["스티커"]
    D["데일리 로그"]
    P["고정 정보"]
    C["체크리스트"]
    T["집중 타이머"]
  end
  S --> S1[("sticky_notes")]
  S -- "크기만" --> S2["환경설정 stickySizes"]
  D --> D1[("daily_logs<br/>하루 한 행")]
  P --> P1[("pinned_info")]
  C --> C1[("checklist_items")]
  T --> T1["이 탭의 메모리<br/>새로고침하면 사라짐"]
  T -- "끝낸 집중 횟수만" --> T2["localStorage<br/>오늘 · 계정별"]
```

- 고칠 때 주의: 스티커 한도 숫자는 `STICKY_LIMIT` 과 `0015` 의 `then 12 else 3` 두 곳에 있다. 바꿀 때는 `STICKY_LIMIT` 과 새 마이그레이션을 함께 고친다. 플랜 문구(`src/screens/settings/sections/PlanCard.tsx`, `src/screens/mobile/screens/profile/PlanSection.tsx`, 비교표 `src/components/billing/planFeatures.ts`)는 `STICKY_LIMIT` 을 읽으므로 따라 바뀐다.

<details>
<summary>코드 위치와 규칙</summary>

| 항목 | 화면 | 훅 → 테이블 | 메모 |
| --- | --- | --- | --- |
| 스티커 | `src/screens/home/StickyNotes.tsx` (`DeskBoard`, 저장 `useDeskBoard`), `src/screens/home/StickyCard.tsx`, `src/components/ResizableSticky.tsx`, 모바일 `src/screens/mobile/sheets/StickySheet.tsx` | `useStickyNotes()` → `sticky_notes` | 무료 3·Pro 12장 |
| 데일리 로그 | `src/screens/home/DailyLogCard.tsx` (PC·모바일 공용) | `useDailyLog()` → `daily_logs` | 하루 한 행, 도메인 id = 날짜 |
| 고정 정보 | `src/screens/home/PinnedInfoCard.tsx` (PC·모바일 공용) | `usePinnedInfo()` → `pinned_info` | |
| 체크리스트 | `src/screens/home/Checklist.tsx`(상태 `useChecklistPanel`), 모바일 `src/screens/mobile/tabs/home/TasksCard.tsx` | `useChecklist()` → `checklist_items` | 낙관적 토글. 끝낸 일은 아래에 접어 두고, PC 는 검색에서 고르면 펼친다 |
| 타이머 | `src/screens/home/FocusTimer.tsx`, `src/screens/home/timers/` | DB 에 저장하지 않음 | 끝나는 시각을 실제 시계와 비교해 탭을 가려도 늦어지지 않는다(`clock.ts`). 다른 화면에 다녀와도 이어지고(`useKeptState.ts`), 끝나면 화면 안내와 탭 제목으로 알린다. 소리와 푸시는 없다 |

- 스티커 한도: 클라이언트(`useStickyNotes` 의 `upsert`)가 새 스티커만 막고, DB 트리거 `check_sticky_plan_limit` (`supabase/migrations/0015_sticky_plan_limits.sql`)이 insert 뒤 다시 센다. 무료로 내려가도 기존 스티커는 고칠 수 있다.
- 스티커 크기는 DB 가 아니라 환경설정 `stickySizes` (`desktop-<id>`, `mobile-<id>` 키)에 저장한다. 스티커를 지우면 키도 지운다.
- 데일리 로그는 id 를 보내지 않고 `onConflict: "user_id,date"` 로 upsert 한다(매퍼 `src/data/source/mappers/daily-log.ts` 가 id 를 빼고, `src/data/source/supabase.ts` 의 `dailyLog` 저장소가 upsert).
- 체크리스트 완료 항목은 `completedAt` 오름차순으로 놓인다. 매퍼 `toRow` 가 `due_at` 을 쓰지 않으므로, 시간 입력을 붙이려면 `src/data/source/mappers/checklist.ts` 부터 고친다.

</details>

## 통합 검색

PC 는 ⌘K / Ctrl+K 오버레이, 모바일은 검색 시트다. 거래·일정·메모·구독·스티커·할 일과 메뉴 바로가기를 한 번에 찾는다.

```mermaid
flowchart LR
  PC["PC 오버레이<br/>⌘K / Ctrl+K"] --> S["useRecordSearch<br/>(공용)"]
  MO["모바일 검색 시트"] --> S
  S --> A["거래 · 일정"] --> A1["모달 열기"]
  S --> B["메모"] --> B1["?id= 로 이동"]
  S --> C["구독 · 스티커<br/>할 일"] --> C1["해당 항목 위치로 이동"]
```

- 고칠 때 주의: 검색 대상 필드는 거래·일정·메모가 `recordSearch.ts` 의 `matches*`, 구독·스티커·할 일이 `src/hooks/useRecordSearch.ts` 안에 있다. PC·모바일이 둘 다 이 두 파일을 쓰므로 여기만 고치면 된다. 메모 본문은 `memoPlainText` 로 HTML 태그를 뺀 뒤 찾는다(태그 속성값이 걸리지 않게). 메뉴 바로가기의 이미지 도구는 `IMAGE_TOOLS_PUBLIC` 을 따른다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/components/SearchOverlay/SearchOverlay.tsx`(상태 `useSearchOverlay`), 결과 묶음과 메뉴 목록은 `src/components/SearchOverlay/searchEntries.ts`, 검색창 틀 `SearchFrame` 은 메모 빠른 검색과 함께 쓴다. 단축키와 결과 이동은 `app/dashboard/layout.tsx` 의 `navigateFromSearch` 에 있다. 모바일은 `src/screens/mobile/sheets/SearchSheet.tsx`(결과 묶음 `search/searchGroups.ts`).
- 로직: `src/hooks/useRecordSearch.ts` (목록별 필터, PC·모바일 공용), `src/data/recordSearch.ts` (`matchesTransaction`, `matchesEvent`, `matchesMemo`, `searchGroup`).
- 규칙: 검색어는 호출부에서 trim·소문자로 바꿔 넘긴다. 거래는 금액 숫자와 표시 금액 기호(`₩`, `,`, `+`, `−`)로도 찾고, 일정은 "날짜 시간" 조합으로도 찾는다. 이름이 맞는 것(같음 → 들어 있음)이 분류 안에서도, 분류끼리도 먼저 온다(`byName`·`byRank`). 줄에 보이지 않는 곳(거래 메모 등)에서 찾았으면 "메모: …"처럼 까닭을 적는다. PC 에서 결과를 고르면 거래·일정은 모달, 메모는 `?id=`, 구독·스티커·할 일은 `#sub-…`·`#sticky-…`·`#todo-…` 앵커로 이동한다. 모바일은 시트를 열고, 할 일은 홈에서 그 줄까지 스크롤해 잠깐 표시한다(`useTaskTarget`).

</details>

## 데이터 내보내기

거래는 CSV, 주요 기록은 JSON 으로 받는다.

```mermaid
flowchart TD
  A["설정 → 데이터"] --> C1["거래 CSV<br/>전체 기간"]
  A --> J["주요 기록 JSON"]
  B["거래 화면"] --> C2["거래 CSV<br/>이번 달의 필터 결과"]
  M["모바일 프로필"] --> C1
  J --> Y["거래 · 일정 · 메모 · 스티커 · 할 일<br/>구독 · 고정 정보 · 오늘의 한 줄<br/>반복 거래·예산 · 자동 분류 · 저축 목표"]
  J -. "빠짐" .-> N["화면 설정 · 결제 내역"]
```

- 고칠 때 주의: 열을 추가할 때 기존 열 순서는 그대로 두고 뒤에 붙인다(`columns` 주석). `tests/settings-export.test.ts` 가 헤더와 수식 방지를 검사한다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: 설정 → 데이터(`src/screens/settings/sections/Data.tsx`, 저장 `useDataExport.ts`)에서 거래 CSV(전체 기간)와 주요 기록 JSON 을 받는다. 거래 화면의 "CSV 내보내기"는 현재 달의 필터 결과만 담는다. 모바일 프로필(`src/screens/mobile/screens/Profile.tsx`)은 거래 CSV 만 있다.
- 로직: `src/lib/exportData.ts` — `buildTransactionsCsv(txns, "settings" | "monthly")`, `buildFullExportJson`, `triggerDownload` (안에서 `src/lib/download.ts` 의 `downloadBlob` 을 부른다).
- 규칙: CSV 는 BOM + CRLF 다. `=`·`+`·`-`·`@` 로 시작하는 텍스트는 앞에 `'` 를 붙여 스프레드시트 수식으로 실행되지 않게 한다. 두 레이아웃 모두 마지막 열이 "거래 상대"다.
- JSON 범위: 거래·일정·메모·스티커·할 일·구독·고정 정보·데일리 로그는 화면의 목록을 쓴다. 반복 거래·예산, 자동 분류, 저축 목표는 누를 때 `loadLedgerSettings` 가 DB 에서 끝까지 새로 읽는다. 하나라도 읽지 못하면 파일을 만들지 않는다. 여덟 목록이 모두 로드돼야 버튼이 켜진다.

</details>

## 설정

`/dashboard/settings` 한 화면에 탭 8개(`?tab=`)가 있다: 프로필 · 테마·외관 · 가계부 설정 · 알림 · 도구 설정 · 보안·잠금 · 데이터 · 계정·결제. 왼쪽 검색으로 개별 설정 이름까지 찾는다.

```mermaid
flowchart LR
  A["설정 변경"] --> B["화면에<br/>바로 반영"] -- "600ms 뒤" --> C["서버의 최신 값 읽기"] --> D["바꾼 값만 합치기"] --> E[("profiles.preferences")]
```

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/settings/SettingsPage.tsx` (조립), 섹션 목록과 검색어 `src/screens/settings/settingsSections.ts` 의 `SETTINGS_SECTIONS`, 메뉴 `src/screens/settings/SettingsNav.tsx`, `src/screens/settings/sections/` 의 섹션 파일, 한 줄 `src/screens/settings/SettingRow.tsx`, 스위치는 공용 `Switch`, 계정 삭제 `src/screens/settings/DeleteAccountModal.tsx`.
- 실제로 동작하는 항목: 이름, 다크 모드, 포인트 컬러, 미니 달력 표시, 월급일, 자동 분류·정기결제 후보로 가는 링크(거래 화면의 반복 · 자동 분류 탭), 구독 결제 알림, 비밀번호 변경(이메일 가입 계정), 내보내기, 계정 삭제, Pro 구독(카드 등록·변경, 해지, 결제 내역).
- 아직 없는 항목은 `src/screens/settings/comingSoonItems.ts` 에 모아 두고, `ComingSoonCard` 가 섹션 맨 아래에 "준비중" 배지가 붙은 목록으로만 보여 준다(누를 것이 없다). 지금 가계부 6 · 알림 6 · 보안 5 · 도구 5 · 데이터 2 · 외관 1개다. 기능을 붙일 때는 여기서 빼고 `SettingRow` 로 옮겨 저장까지 연결한다. 저장되지 않는 컨트롤을 켜 두지 않는다.
- 환경설정 값: `usePreferences()` (`src/data/preferences.ts`, `src/store/preferences.ts`). 로그인 계정은 바꾼 뒤 600ms 디바운스로 `profiles.preferences` 에 저장하는데, 다른 기기 값을 지우지 않도록 매번 서버 값을 읽어 합친다.
- 비밀번호 변경: 현재 비밀번호를 확인하고 새 비밀번호는 8자 이상만 받는다(`MIN_PASSWORD_LENGTH`). Google 가입 계정은 비밀번호가 없어 폼을 잠근다. 모바일은 재설정 메일을 보낸다.
- 계정·결제: 아래 [Pro 구독](#pro-구독).
- 계정 삭제: 비밀번호가 있는 계정은 비밀번호를 다시 확인하고, 탈퇴 함수도 5분 안에 확인했는지 서버에서 본다. Google 전용 계정은 `삭제` 입력만 받는다([탈퇴 함수](../../supabase/functions/delete-account/README.md)).
- 모바일에는 탭 8개가 없다. 메뉴(`src/screens/mobile/tabs/Menu.tsx`)·프로필·테마 화면으로 나뉘고, `/dashboard/settings` 는 모바일에서 프로필 화면으로 열린다(`src/screens/mobile/navigation.ts`).

</details>

## Pro 구독

설정 → 계정·결제와 모바일 프로필에서 카카오페이를 등록하고, 결제 예정일을 보고, 결제 수단을 바꾸고, 해지한다. 결제 내역과 영수증도 여기에 있다. 데모에서는 쓸 수 없다.

```mermaid
flowchart LR
  F["무료"] -- "카카오페이 등록" --> T["7일 체험"] -- "자동 결제" --> P["Pro"]
  P -- "해지" --> E["기간 끝까지 Pro"] --> F
  P -- "결제 거절" --> R["하루에 한 번<br/>다시 결제"]
  R -- "3번 연속 실패" --> F
```

- 고칠 때 주의: 여기는 화면만 다룬다. 청구·환불 규칙은 [결제](billing.md)를 먼저 읽는다. 위의 [구독](#구독)은 사용자가 적는 정기구독 기록이라 Pro 결제와 관계없다.

<details>
<summary>코드 위치와 규칙</summary>

- 화면: `src/screens/settings/sections/Account.tsx` → `AccountView`·`PlanCard`(PC), `src/screens/mobile/screens/Profile.tsx` 의 `profile/PlanSection.tsx` 와 `src/screens/mobile/sheets/UpgradeSheet.tsx`(모바일). 공용은 `src/components/billing/` 의 `BillingStatus`·`PaymentHistory`·`PlanPicker`·`PlanComparison`. 비교표의 한도는 `planFeatures.ts` 가 실제로 막는 상수에서 읽는다(`tests/plan-comparison.test.ts`).
- 훅: `usePlanCheckout()`(`src/data/plan/useUserPlan.ts`)이 플랜·구독 상태·결제 수단 등록·변경·해지를 함께 준다. 문구는 `src/lib/billing/messages.ts` 에서만 만든다.
- 규칙: 무료 체험은 이 계정이 쓸 수 있다고 서버가 확인했을 때만 약속한다(`proOffer`). 결제 조건을 알기 전에는 결제 버튼을 보여 주지 않는다. 주소에 붙어 온 결제사의 `message` 는 화면에 쓰지 않는다.
- 결제 키가 없는 환경(501)은 오류가 아니라 "결제 준비 중"으로 보여 준다.

</details>

## 계산기

연봉 실수령과 대출 이자를 브라우저에서 계산하고, 저장하지 않는다.

```mermaid
flowchart LR
  A["/dashboard/salary"] --> A1["calcSalary<br/>4대보험 요율 상수"]
  B["/dashboard/loan"] --> B1["calcLoan<br/>원리금 · 원금 · 만기일시"]
  C["/dashboard/cash<br/>(옛 경로)"] --> B1
```

- 고칠 때 주의: 요율·상한은 해마다 바뀌는 상수다(지금 2027년). 값을 올릴 때 `RATE_YEAR` 와 주석의 출처도 함께 고친다. 국민연금 상한은 해마다 7월에 바뀐다. 계산 회귀는 `tests/calculators.test.ts`·`tests/tools.test.ts` 에 있다.

<details>
<summary>코드 위치와 규칙</summary>

- 연봉 실수령: `/dashboard/salary` → `src/screens/salary/SalaryCalcPage.tsx`(입력 `SalaryInputs`, 결과 `Payslip`), 계산은 `src/screens/salary/salary.ts` 의 `calcSalary`. 4대보험 요율 `RATES`, 국민연금 상한 `NATIONAL_PENSION_MAX` 가 파일 상단 상수이고, 퇴직금 포함이면 연봉의 12/13 을 기준으로 삼는다.
- 대출 이자: `/dashboard/loan` → `src/screens/loan/LoanSearch.tsx` (`LoanCalcPage`: `LoanConditions`·`LoanSummary`·`LoanSchedule`), 계산은 `src/screens/loan/calculator.ts` 의 `calcLoan` (원리금 균등·원금 균등·만기일시, 거치 기간).
- `/dashboard/cash` 는 별도 계산기가 아니라 대출 계산기의 옛 경로다. 같은 `LoanCalcPage` 를 그리고, `src/lib/nav.ts` 의 `PATH_ALIASES` 가 사이드바를 `loan` 으로 표시한다.
- 둘 다 클라이언트 전용이고 저장하지 않는다. 모바일도 메뉴에서 같은 화면을 열고, 머리줄만 뒤로 버튼이 있는 것으로 바뀐다(`onBack`). 화면 아래 제휴 링크는 `src/components/PartnerLinks.tsx` + `src/data/partners.ts` (계약 전에는 공식 페이지 + UTM).

</details>

## 무료 도구 (이미지 자르기·이미지 → PDF)

로그인 없이 쓰는 공개 도구다. 파일은 서버로 가지 않는다.

```mermaid
flowchart LR
  F["내 기기의 이미지"] --> B
  subgraph B["브라우저 안에서만 처리"]
    C["이미지 자르기"]
    P["PDF 만들기"]
  end
  B --> D["내 기기에 저장"]
```

- 고칠 때 주의: PDF 는 원본 크기와 페이지 순서, 휴대폰 사진의 방향(EXIF, `src/screens/tools/jpeg-orientation.ts`)을 지켜야 한다(`tests/tools.test.ts`, `e2e/tools.spec.ts`).

<details>
<summary>코드 위치와 규칙</summary>

- 경로: `/tools/crop`, `/tools/pdf`. 로그인 없이 쓰는 셸 `app/tools/layout.tsx` 아래에 있다. 비로그인이면 공개 머리줄(`app/tools/PublicBar.tsx`), 로그인했거나 데모면 PC 는 사이드바, 모바일은 뒤로 버튼을 보인다(`src/screens/tools/toolShell.ts`). 다크 모드와 포인트 컬러도 이때만 입힌다(`app/tools/MemberEffects.tsx`). `proxy.ts` 의 matcher 는 `/` 와 `/dashboard/:path*` 뿐이라 인증을 거치지 않는다.
- 화면: `src/screens/tools/ImageTools.tsx` (`CropCanvasPage`, `PdfCanvasPage`) → 지연 로딩 `src/screens/tools/CropEditor.tsx` (react-easy-crop, 상태 `useCropEditor`), `src/screens/tools/PdfEditor.tsx`(상태 `usePdfEditor`). PDF 생성은 `src/screens/tools/pdf.ts` 의 `buildPdf` (pdf-lib), `pageSizeFor`.
- 규칙: 모든 처리가 브라우저 안에서 끝나고 파일을 서버로 보내지 않는다. 검색엔진용 메타데이터와 JSON-LD 는 각 `page.tsx` 에 있다.
- 노출 토글: `src/lib/feature-flags.ts` 의 `IMAGE_TOOLS_PUBLIC` 이 사이드바·검색·모바일 메뉴·랜딩·sitemap 노출을 한 번에 켜고 끈다. 라우트 자체는 늘 살아 있다.

</details>

## 랜딩·데모

로그인하지 않은 방문자가 처음 보는 화면과, 데모 모드의 진입 조건이다.

```mermaid
flowchart TD
  A["/ 방문"] --> B{{"로그인했거나<br/>데모 모드인가?"}}
  B -- "예" --> C["/dashboard"]
  B -- "아니오" --> L["랜딩<br/>맛보기는 저장하지 않음"]
  D["데모 모드의 대시보드"] --> E["상단 배너의 '시작하기'"] --> F["live 로 전환 후 로그인"]
```

- 고칠 때 주의: 데모도 플랜은 무료로 본다(스티커 3장, 규칙 종류별 3개). 키 없이 `pnpm dev` 를 띄웠을 때의 동작은 [runbook.md](runbook.md) 의 "키를 안 넣었는데 로그인된다" 항목을 본다.

<details>
<summary>코드 위치와 규칙</summary>

- `/` 는 `app/page.tsx` 다. 서버 컴포넌트 `src/screens/landing/LandingPage.tsx` 와 클라이언트 `src/screens/landing/LandingRedirect.tsx` (로그인 상태이거나 데모 모드면 `/dashboard` 로 이동)를 함께 그린다. 쿠키가 있는 로그인 사용자의 서버 쪽 이동은 `proxy.ts` 가 맡는다. 구역마다 컴포넌트와 CSS 모듈이 있다(`Features`·`InteractiveDemo`·`Gallery`·`Pricing`·`Faq`·`LandingFooter`). 메뉴 주소는 `src/screens/landing/links.ts`, 예시 화면의 금액은 `src/screens/landing/sample.ts` 에만 둔다. 요금 구역의 가격과 한도는 앱이 쓰는 상수에서 읽는다. 근거 없는 약속과 예시 금액의 합은 `tests/landing.test.ts` 가 확인한다.
- 약관(`/terms`)과 개인정보처리방침(`/privacy`)은 `app/terms/page.tsx`·`app/privacy/page.tsx` 다. 운영자 정보는 `src/lib/legal.ts` 한 곳에서 읽고, 빈 항목이 있으면 "초안" 안내가 뜨고 검색에서 빠진다(`tests/legal.test.ts`). 가격·체험·재시도 횟수는 코드 상수를 그대로 쓴다.
- 랜딩의 "직접 눌러보세요" 영역 `src/screens/landing/InteractiveDemo.tsx` 는 컴포넌트 상태(`useLandingDemo`)만 쓰는 맛보기라 아무것도 저장하지 않는다.
- 앱 데모 모드: `src/store/dataMode.ts` 의 `mode` 가 `mock` 이면 시드 저장소(`src/data/source/mock.ts`, 각 `src/data/*.ts` 의 `*_SEEDS`)를 쓴다. 개발 서버에 `NEXT_PUBLIC_DAYFLOW_DEMO=1` 을 주고 Supabase 키를 비웠을 때(`pnpm dev:demo`, e2e 서버)만 `mock` 으로 시작하고, 그 밖에는 Tweaks 패널(`app/dashboard/DashboardTweaks.tsx`)에서 바꾼다. 모드는 저장하지 않아 새로고침하면 처음 값으로 돌아간다.
- `src/components/DemoBanner.tsx` 는 데모일 때 상단 배너를 띄우고, "시작하기"를 누르면 `live` 로 바꿔 로그인으로 보낸다.
- 시드는 오늘 날짜를 기준으로 만든다(`src/data/seed-clock.ts`). 날짜에 민감한 e2e 는 `page.clock.setFixedTime` 으로 날짜를 고정한다(예: `e2e/ledger-rules.spec.ts`).

</details>

## 관련 문서

- [architecture.md](architecture.md) — 데이터 레이어(저장소·도메인 훅)와 대시보드 레이아웃 구조
- [frontend.md](frontend.md) — 화면을 만들 때 지킬 규칙
- [billing.md](billing.md) — Pro 결제의 청구·해지·환불
- [database.md](database.md) — 테이블·트리거·RPC·RLS
- [testing.md](testing.md) — 테스트 실행과 "무엇을 고치면 무엇을 돌리나"
- [runbook.md](runbook.md) — 운영 중 문제 대응
- [getting-started.md](getting-started.md), [environments.md](environments.md)
- [docs/redesign-2026-12.md](../redesign-2026-12.md) — 화면별 UI 명세(§5)
- [docs/schema-alignment.md](../schema-alignment.md) — 도메인 필드 ↔ 컬럼 대응
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — Supabase 경로 수동 검증
- [README.md](../../README.md) — 사용자 관점의 기능 설명(빠른 기록 문법, 오늘의 예산, 반복 거래, 은행 거래 가져오기)
