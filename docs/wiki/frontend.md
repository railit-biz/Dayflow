# 프론트 규칙

[← 위키 홈](README.md)

이 저장소에서 화면 코드를 쓸 때 지킬 규칙과 쓸 부품을 모았다. 새 화면·모달·시트를 만들기 전, 또는 리뷰에서 "이건 규칙 위반인가" 싶을 때 읽는다. 색·크기 값과 화면별 디자인 규칙의 원본은 [docs/redesign-2026-12.md](../redesign-2026-12.md)이고, 여기서는 요약만 한다.

## 한눈에: 규칙과 막는 장치

| 규칙 | 막는 장치 |
| --- | --- |
| 접근성(jsx-a11y recommended) | `pnpm lint`. `--max-warnings 0` 이라 경고도 실패 |
| `@ts-nocheck`·`@ts-ignore` 금지, `@ts-expect-error` 는 설명 필수 | `pnpm lint` (`@typescript-eslint/ban-ts-comment`) |
| 타입 오류 0 | `pnpm typecheck`, `pnpm build`(`next.config.ts` 의 `ignoreBuildErrors: false`) |
| 화면이 쓰는 CSS Module 클래스가 실제로 있어야 함 | `tests/ui-styles.test.ts` |
| 토큰 글자색·바탕 대비 4.5:1(입력 경계 3:1) | `tests/ui-contrast.test.ts` |
| CSS Module 사용, 새 글로벌 클래스 금지, hex 대신 토큰, `any` 금지, 해요체, 가짜 버튼 금지 | 장치 없음. 리뷰에서 본다 |

## 디자인 토큰

모든 토큰은 `src/styles/styles.css` 맨 위 `:root` 에 있다(`--highlight` 와 옛 이름 별칭만 바로 아래 `:root, body` 블록). 값의 근거와 쓰임은 스펙 §3·§8.1.

| 묶음 | 이름 |
| --- | --- |
| 바탕·선 | `--paper`(페이지) · `--surface`(카드·입력·모달) · `--sunken`(트랙·칩) · `--line` · `--line-strong` · `--control-line`(입력·버튼 경계) |
| 글자 | `--ink`(본문·지출) · `--ink-2`(보조) · `--ink-3`(캡션) · `--on-ink`(채운 바탕 위 글자) |
| 포인트·의미 | `--highlight`(= `--yellow`, 사용자가 고른 포인트 컬러) · `--on-highlight` · `--income` · `--success` · `--warning` · `--alert` · `--scrim` |
| 일정 분류 | `--cat-work` · `--cat-me` · `--cat-body` · `--cat-money` · `--cat-etc`. 직접 쓰지 않고 `eventColor(event)`(`src/lib/categories.ts`)로 고른다 |
| 스티커 전용 | `--pink`, `--blue`, `--yellow` 와 각 `-edge`, `--tape`. `--green` 은 레거시라 새로 쓰지 않는다 |
| 글자 크기 | `--text-hero`(56) · `--text-2xl`(36) · `--text-xl`(24, 화면 제목) · `--text-lg`(18) · `--text-md`(15) · `--text-base`(14) · `--text-sm`(13) · `--text-xs`(12). 굵기 `--weight-*`, 자간 `--tracking-*`, 행간 `--leading-*` |
| 모서리 | `--radius-sm`(8) · `--radius-md`(12) · `--radius-lg`(16) · `--radius-pill` |
| 간격 | `--space-1`(4) … `--space-7`(32). 카드 안쪽 `--space-6`, 카드 사이 `--space-5` |
| 그림자 | `--shadow-sm` · `--shadow-md` · `--shadow-paper`(스티커) · `--shadow-lift`(모달·시트). 카드에는 쓰지 않는다 |
| 글꼴 | `--sans` · `--hand` · `--code` |

- `--bg`, `--card`, `--ink-soft`, `--ink-mute`, `--accent`, `--red` 같은 옛 이름은 `:root, body` 의 별칭 블록에 남아 있다. 새 코드는 정식 이름을 쓴다.
- 다크 모드는 `body.dark` 가 정식 토큰만 다시 정의하고 별칭은 따라온다. 그래서 토큰만 쓰면 다크가 공짜로 된다.
- `--yellow` 는 `src/hooks/useBodyTheme.ts` 가 포인트 컬러 설정에 따라 `<html>` 인라인으로 덮어쓴다. 대시보드 레이아웃과 로그인한 이미지 도구(`app/tools/MemberEffects.tsx`)가 쓴다.
- 라이트 화면 안의 어두운 구역(로그인 화면 왼쪽 등)은 `data-theme="dark"` 를 붙이고 그 요소에 `background: var(--paper); color: var(--ink)` 를 준다. `body.dark` 로만 적은 예외는 이 구역에 먹히지 않는다.

## CSS 규칙

글로벌 CSS 는 아래 두 곳뿐이다. 더 늘리지 않는다.

| 파일 | 내용 | 불러오는 곳 |
| --- | --- | --- |
| `src/styles/styles.css` | 토큰, `body` 기본값, 옛 글로벌 클래스(`.modal*`, `.field`, `.seg`, `.cat-chip`, `.color-chip`, `.section-h`, `.row`, `.muted`, `.tag`) | `app/layout.tsx` |
| `src/components/Modal.css` | 모달 안 공용 클래스(`.big-input`, `.parsed-preview`, `.quick-tip`, `.nl-example`, `.modal-foot.edit` 등) | `src/components/Modal.tsx` |

- **컴포넌트 옆 `*.module.css`** 에 스타일을 둔다. 예: `src/screens/subs/SubFormModal.tsx` + `src/screens/subs/SubFormModal.module.css`. 조건부 클래스는 `src/components/ui/cx.ts` 의 `cx()` 로 합친다.
- **새 글로벌 클래스를 만들지 않는다.** 지금 화면이 쓰는 것은 `modal-head`·`modal-body`·`modal-foot` 처럼 모달 틀뿐이다. 나머지 옛 클래스는 쓰는 화면이 없으니 새로 쓰지 않는다.
- **새 CSS 에 hex 를 쓰지 않는다.** 토큰을 쓴다. 지금 CSS Module 에 남은 hex 는 없다.
- 다크에서는 `color-scheme: dark` 라 글자색을 정하지 않은 `button`·`input` 은 밝아진다. 밝은 바탕(스티커·형광) 위 컨트롤은 `color` 를 꼭 적는다(스펙 §8.1).
- CSS Module 클래스 이름을 바꾸거나 지웠으면 `pnpm test` 의 `tests/ui-styles.test.ts` 가 화면 쪽 참조를 잡아낸다.

## 공용 컴포넌트

### `src/components/ui/` — 화면의 기본 부품

`import { Button, Field } from "@/components/ui";` 처럼 한 경로에서 가져온다. 상세 props 는 스펙 §4·§8.2.

```mermaid
flowchart LR
  Q["무엇을 그리나?"]
  Q --> A["누르는 것"]
  A --> A1["글자: Button<br/>아이콘만: IconButton"]
  A --> A2["하나만 고르기: Segmented<br/>주소가 바뀌는 탭: SegmentedNav<br/>알약 선택: Chip"]
  Q --> B["입력"] --> B1["Field<br/>켜고 끄기: Switch · Checkbox"]
  Q --> C["표시"] --> C1["제목: PageHeader · 틀: Card<br/>금액: Amount · 라벨: Badge<br/>비율: ProgressBar · 알림: Notice<br/>목록: RowList · Table<br/>빈 목록·오류: EmptyState"]
  Q --> D["띄우는 창"] --> D1["PC: Modal<br/>모바일: Sheet"]
```

| 컴포넌트 | 언제 쓰나 |
| --- | --- |
| `Button` | 글자 있는 버튼. `variant`: `primary` · `secondary`(기본) · `ghost` · `danger`, `size`: `lg`(52, 모바일 시트 하단) · `md`(44) · `sm`(36). `href` 를 주면 `next/link` |
| `IconButton` | 아이콘만 있는 버튼. `aria-label` 이 타입으로 필수 |
| `Segmented` | 몇 개 중 하나만 고르는 전환(필터, 주기). 그룹 이름(`aria-label`/`aria-labelledby`)이 타입으로 필수 |
| `Chip` | 선택형 알약 버튼(분류 고르기 등). `selected` 를 주면 `aria-pressed` |
| `Card` | 카드 틀. `heading`·`actions` 로 머리줄, `padding` 으로 안쪽 여백 |
| `PageHeader` | 화면 제목(h1). `sub` + `subPlacement`(위·옆·아래), `children`(제목 옆), `actions`(오른쪽) |
| `Amount` / `formatAmount` | 금액 표시. ₩·쉼표·부호(지출은 U+2212)·수입 색을 한 곳에서 |
| `Badge` | 작은 라벨. `tone`: `neutral` · `highlight` · `income` · `alert` · `soon`(준비중) |
| `Field` | 라벨 + 입력 하나 + 도움말·오류. `id`·`aria-describedby`·`aria-invalid` 를 자동으로 잇는다 |
| `EmptyState` | 빈 목록·오류 화면. 제목 + 설명 + 선택 액션 |
| `SegmentedNav` / `TextLink` | 주소로 나뉘는 탭 한 줄 / 밑줄 글자 링크 |
| `Switch` / `Checkbox` | 바로 저장되는 설정 / 저장 버튼이 있는 폼과 할 일 |
| `ProgressBar` / `StackedBar` | 비율 막대 / 전체를 몫으로 나눈 막대 |
| `Notice` | 화면 안 알림 한 줄 |
| `RowList`+`Row` / `KeyValueList` / `Table` | 카드 안 줄 목록 / 이름–값 줄 / 실제 표 |
| `Avatar` / `Dot` / `Marker` / `DoneMark` | 사용자 원 / 색 점 / 형광펜 / 완료 체크 원 |

### 그 밖의 공용 컴포넌트

| 컴포넌트 | 위치 | 언제 쓰나 |
| --- | --- | --- |
| `Modal` | `src/components/Modal.tsx` | PC 대화상자. `role="dialog"`, `aria-modal`, `label` 필수. 포커스 가두기·ESC·포커스 복귀는 `src/hooks/useDialog.ts` |
| `ModalCloseButton`, `ModalEditActions`, `useModalAction` | `src/components/ModalActions.tsx` | 모달 닫기 버튼, 저장·삭제(삭제 확인 포함) 하단 줄, 저장 상태 |
| `ModalForm.module.css` | `src/components/ModalForm.module.css` | 모달 안 폼 뼈대(`form`, `fields`, `group`, `pair`, `chipRow`, `error`) |
| `AppFrame`, `Sidebar`, `Topbar`, `LoadingScreen`, `PageSkeleton` | `src/components/Shell.tsx`(모아서 내보내기) | PC 셸. 실제 파일은 `AppFrame`·`Sidebar`·`Topbar`·`Loading` 으로 나뉜다. `Topbar` 는 PC 홈에서만 쓴다 |
| `Brand` | `src/components/Brand.tsx` | D 마크 + 이름. `href` 를 주면 링크 |
| `ConfirmActions` | `src/components/ConfirmActions.tsx` | 목록 줄의 삭제처럼 버튼을 확인 묶음으로 바꾸는 부품. 포커스를 함께 옮긴다 |
| `Desk`, `StickyPaper` | `src/components/Paper.tsx` | 점 무늬 판과 스티커 종이의 모양 |
| `PlanComparison`, `PlanPicker` | `src/components/billing/` | 무료·Pro 비교표(한도는 `planFeatures.ts` 가 실제 상수에서 읽는다), 결제 주기 선택 |
| `Icon` | `src/components/Icon.tsx` | 모든 아이콘. 이름 목록은 스펙 §8.4 |
| `SearchOverlay` | `src/components/SearchOverlay/SearchOverlay.tsx` | ⌘K 전체 검색. 레이아웃이 그리고, 열기는 `useSearchStore`. 검색창 틀 `SearchFrame` 은 메모 빠른 검색도 쓴다 |
| `CalendarEventRow` | `src/components/CalendarEventRow.tsx` | 일정 한 줄(홈 미니 캘린더·캘린더 화면) |
| `WonInput`, `TxnTypeSelector`, `ResizableSticky` | `src/components/` | 원 단위 입력, 수입·지출 선택, 크기 조절 스티커 |
| `DemoBanner` | `src/components/DemoBanner.tsx` | mock 모드 상단 띠 |

### 모바일 전용 (`src/screens/mobile/`)

| 부품 | 언제 쓰나 |
| --- | --- |
| `sheets/Sheet.tsx` | 모든 바텀시트의 틀(머리·본문·고정 하단 줄). `size="full"` 은 긴 화면 |
| `sheets/useSheet.ts` | `Sheet` 안에서 쓰는 동작: ESC, 포커스 가두기, 배경 inert, 끌어내려 닫기 |
| `sheets/useSheetAction.ts` + `sheets/SheetFormActions.tsx` | 시트 저장·삭제 상태와 하단 버튼 줄. 성공하면 토스트를 띄우고 닫는다. 둘째 인자(`discardQuestion`)를 주면 적던 내용을 버리기 전에 묻는다 |
| `useOverlayHistory.ts` | 뒤로가기가 시트·새 메모만 닫게 한다. `MobileApp` 이 한 번만 쓰므로 새 시트에서 따로 부르지 않는다 |
| `sheets/MobileSheets.tsx` | 어떤 시트가 무엇을 들고 열렸는지 관리. 새 시트는 여기와 `MobileApp` 에 연결한다 |
| `shared/SubHeader.tsx` | 스택 화면 머리줄(뒤로 + h1 + 액션, 아래 설명) |
| `shared/ChipRow.tsx` | 가로로 넘기는 칩 한 줄. `ChipNav`(보기 나누기, 거래 탭), `ChipFilter`(거르기) |
| `shared/SwipeRow.tsx` | 옆으로 밀어 삭제(`onDelete`)나 다른 동작(`actions`)을 여는 목록 행 |
| `shared/Toast.tsx` | `showToast(message, tone)`, `showSaveError()` |
| `shared/MobileScreenState.tsx` | `MobileListState` 로 목록의 로딩·오류·빈 상태 |

## 화면을 나누는 방법

계산, 상태, 그리기를 다른 파일에 둔다. 저장소 없이도 상태별 화면을 테스트하려는 것이다.

```mermaid
flowchart LR
  A["계산<br/>budgetRows()<br/>src/lib/ledger-rules.ts"] --> B["훅<br/>useBudgetRows.ts<br/>상태 · 저장"] --> C["조립<br/>tabs/BudgetTab.tsx"] --> D["그리기<br/>tabs/BudgetList.tsx<br/>props 만"]
  A -.-> T1["단위 테스트"]
  D -.-> T2["상태별 렌더 테스트"]
```

| 나누는 것 | 파일 | 규칙 |
| --- | --- | --- |
| 계산 | `*.ts` | 순수 함수. 오늘 날짜는 인자로 받는다 |
| 상태·저장 | `use*.ts` | 저장소 훅·`useAuth`·`fetch` 는 여기서만 부른다 |
| 그리기 | `*.tsx` | props 만 받는다. 빈 목록·불러오는 중·실패·잠김을 props 로 고를 수 있게 한다 |
| 조립 | `*Page.tsx`, 탭 | 훅이 준 값을 내려 준다 |

- 렌더 테스트는 `tests/support/render.ts` 로 쓴다. 방법은 [테스트](testing.md#상태별-렌더-테스트).
- PC 와 모바일이 같은 내용을 보여 주면 계산과 훅은 하나를 쓰고 모양만 나눈다.
- 한 파일이 약 300줄을 넘으면 나눌 곳이 있는지 본다. 두세 줄짜리를 억지로 쪼개지는 않는다.
- **예산 상태는 `budgetUsage(쓴 돈, 예산)`(`src/lib/budget-status.ts`) 하나로 정한다.** 85%(`BUDGET_NEAR_PERCENT`)부터 "거의 다 썼어요", 쓴 돈이 예산 이상이면 "초과"다. 딱 맞게 썼으면(`excess` 가 0) "예산을 다 썼어요"라고 적는다. 화면에서 85나 100과 직접 비교하지 않는다.
- 목록의 짧은 날짜("오늘 12.23", "내일", "25일 금")는 `src/lib/day-label.ts` 를 쓴다.

## PC 와 모바일

- 분기는 대시보드 레이아웃 한 곳이다. `useIsMobileScreen()` 또는 환경설정 `forceMobile` 이면 `MobileApp` 을 그린다. 화면 안에서 다시 PC·모바일을 가르지 않고, 폭을 직접 비교하는 새 조건도 만들지 않는다(기준은 `src/lib/useMediaQuery.ts` 의 `MOBILE_QUERY`). 구조는 [아키텍처](architecture.md#화면-srcscreens과-pc모바일-공유).
- **첫 렌더에서 `window`·`matchMedia`·`localStorage` 를 읽어 분기하지 않는다.** 서버 HTML 과 달라져 hydration 오류가 난다. `src/lib/useMediaQuery.ts` 는 서버와 hydration 첫 렌더에 `false` 를 주고 그 뒤 실제 값으로 다시 그린다. `window` 는 effect·이벤트 핸들러 안에서만 쓴다.
- 인증 화면은 PC·모바일과 다크 설정을 서버가 모르므로 hydration 이 끝난 뒤에만 그린다(`src/screens/auth/authRoute.ts` 의 `useAuthScreen().hydrated`). 그전에는 `app/(auth)/AuthSkeleton.tsx` 가 로고와 폼 뼈대를 보여 주고, PC·모바일은 CSS 로만 나눈다. 같은 문제가 있는 새 화면은 이 방식을 따른다.
- 같은 기능을 PC·모바일 둘 다에 만들 때는 로직을 훅으로 빼서 함께 쓴다. 예: `src/hooks/useTxnForm.ts` 를 PC `TxnModalForm` 과 모바일 `TxnForm` 이 같이 쓴다. 겉모양(모달 vs 시트)만 따로 만든다.

## 폼과 모달

PC 는 `Modal` + `ModalActions`, 모바일은 `Sheet` + `useSheetAction`. 저장 흐름은 같다.

```tsx
const { upsert, remove } = useSubscriptions();
const action = useModalAction(onClose);          // 모바일: useSheetAction(onClose), run(작업, 성공 토스트 문구, 실패 문구)

const save = () => void action.run(
  () => upsert({ ...sub, name, price }),        // 새 항목이면 sub 가 없어 id 도 없다
  SAVE_FAILED,
);
const del = sub ? () => void action.run(() => remove(sub.id), DELETE_FAILED) : undefined;
```

(`src/screens/subs/SubFormModal.tsx` 와 `src/screens/subs/useSubForm.ts` 를 줄인 것)

```mermaid
stateDiagram-v2
  state "입력 중" as Edit
  state "저장 중 (다시 눌러도 무시, 닫기 막음)" as Busy
  state "실패 문구 표시 (입력 유지)" as Fail
  state "닫힘" as Done
  [*] --> Edit
  Edit --> Busy: action.run()
  Busy --> Done: 성공
  Busy --> Fail: 실패
  Fail --> Busy: 다시 저장
  Edit --> Done: 닫기
  Fail --> Done: 닫기
```

- **저장·삭제 버튼은 도메인 훅의 `upsert`·`remove` 로 끝난다.** `onClose` 만 부르면 입력이 사라진다.
- `action.run()`(`src/hooks/useFormAction.ts`)이 중복 클릭을 막고, 실패하면 오류 문구를 남긴 채 열어 두고, 성공하면 닫는다. 문구는 `SAVE_FAILED`·`DELETE_FAILED` 를 쓴다.
- 새 항목에 `id` 를 넣지 않는다. 수정은 기존 객체를 펼친 뒤 바뀐 값만 덮는다. 이유는 [아키텍처의 데이터 규칙](architecture.md#자주-깨는-데이터-규칙).
- 저장되지 않는 입력(예: 거래 결제수단, 일정 알림)은 폼에 두지 않는다. 입력 모달 구성 규칙(한 줄 입력 + 폼 하나)은 스펙 §8.9.
- 닫기는 `ModalCloseButton`, 삭제 확인은 `ModalEditActions`(모바일은 `SheetFormActions` 의 `deleteAction`)의 확인 단계를 쓴다. 메모 삭제(`src/screens/memo/useMemoPage.ts`) 등에 `window.confirm` 이 남아 있지만 새 모달·시트의 삭제 확인은 이 단계를 쓴다.
- PC 의 거래·일정 모달은 화면에서 직접 그리지 않고 `useModalStore().openTxn(draft)`·`openEvent(draft)` 로 연다(`src/store/modal.ts`). 레이아웃의 `DashboardDialogs` 가 그린다.

## 접근성

`.eslintrc.cjs` 가 `plugin:jsx-a11y/recommended` 를 켜고, `click-events-have-key-events`·`no-static-element-interactions`·`no-noninteractive-element-interactions` 는 `warn` 으로 둔다. `--max-warnings 0` 이므로 사실상 오류다. `no-autofocus` 는 꺼져 있다(모달 첫 입력 포커스 허용).

- 누르는 것은 진짜 `<button type="button">` 이나 `<a href>` 로 만든다. `Button`·`IconButton`·`Chip` 이 이를 대신해 준다.
- `div`·`span` 에 `onClick` 을 달아야만 하는 예외는 해당 줄에 `eslint-disable-next-line <규칙> -- <이유>` 로 이유를 적는다. 지금 이런 예외는 없다. 배경을 눌러 닫는 막은 `role="presentation"` 을 주고 `event.target === event.currentTarget` 일 때만 닫는다(`src/components/SearchOverlay/SearchFrame.tsx`). 같은 형식으로 다른 규칙을 끈 예는 `src/screens/loan/LoanSchedule.tsx`(`no-noninteractive-tabindex`).
- 대화상자는 `Modal`, 시트는 `Sheet` 를 쓴다. 둘 다 포커스 가두기·ESC·포커스 복귀를 한다.
- PC 대시보드 맨 앞에는 "본문으로 바로가기"가 있다(`src/components/AppFrame.tsx` 의 `MAIN_ID`). 본문은 레이아웃의 `<main>` 하나다.
- 확인 버튼으로 바뀌거나 항목이 사라질 때 포커스를 잃지 않게 한다. 목록 줄의 삭제는 `src/components/ConfirmActions.tsx`(모바일 거래는 이를 감싼 `src/screens/mobile/tabs/ledger/DeleteActions.tsx`), 폼과 목록을 오가는 거래 탭은 `src/screens/txns/tabs/useFormFocus.ts` 를 쓴다.
- 아이콘은 항상 `aria-hidden` 이다. 버튼 이름은 글자나 `aria-label` 로 준다.
- 색만으로 뜻을 전하지 않는다. `Amount` 는 수입·지출에 부호를 붙인다.
- 저장 중 상태는 화면에 안 보여도 `role="status"` 로 알린다(`ModalEditActions` 의 `visuallyHidden` 영역, `src/components/ui/visuallyHidden.module.css`).

## 카피 톤

- UI 문구는 한국어 **해요체**다. 예: "데이터를 불러오지 못했어요", "저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요."
- 동작하지 않는 것을 화면에 두지 않는다. 빈 핸들러 버튼, 가짜 수치·후기, 저장되지 않는 입력은 빼거나 "준비중"으로 비활성 표시한다.
- 설정 화면의 미구현 항목은 `src/screens/settings/comingSoonItems.ts` 에 적는다. `ComingSoonCard` 가 섹션 맨 아래에 "준비중" `Badge` 가 붙은 목록으로 그리고, 누를 수 있는 컨트롤은 두지 않는다. 예: `src/screens/settings/sections/Tools.tsx`.
- 결제·플랜 문구는 실제로 막힌 기능만 적는다. 무엇이 막혀 있는지는 [아키텍처의 플랜 표](architecture.md#플랜으로-막힌-기능).

## 아이콘과 글꼴

- 아이콘은 `Icon`(`src/components/Icon.tsx`)만 쓴다. 24 격자, 선 굵기 1.6, `currentColor`. 없는 아이콘은 같은 격자·굵기로 `paths` 에 추가한다. 없는 이름은 빈 `<svg>` 가 된다.
- 이모지를 아이콘처럼 쓰지 않는다.
- 글꼴은 `app/layout.tsx` 가 넣는다. 모두 미리 받지 않고 **화면에 나온 글자의 조각만** 받는다. `@import url(...)` 로 웹폰트를 부르지 않는다.
- Pretendard 는 `next/font` 를 쓰지 않는다. 통파일이 2MB 라 패키지의 조각 CSS(`pretendardvariable-dynamic-subset.css`)를 불러오고, 변수와 대체 글꼴은 `app/fonts.module.css` 에 있다.

| 변수 | 글꼴 | 쓰는 곳 |
| --- | --- | --- |
| `--sans` | Pretendard 가변(`pretendard` 패키지의 조각 CSS) | 본문 전체 |
| `--hand` | Gaegu(`next/font/google`, `preload: false`) | 로고(`src/components/Brand.module.css` 의 `.name`)에만 |
| `--code` | JetBrains Mono(`next/font/google`, `preload: false`) | 코드 블록(`src/screens/memo/MemoBody.module.css`, `src/screens/guide/GuidePage.module.css`) |

- 숫자는 `body` 의 `font-variant-numeric: tabular-nums` 로 폭이 고정된다. 금액에 고정폭 글꼴을 따로 쓰지 않는다. `--mono` 는 `--sans` 의 레거시 별칭이다.

## TypeScript

- `@ts-nocheck`·`@ts-ignore` 는 lint 오류다. 꼭 필요하면 `// @ts-expect-error <이유>` 를 쓴다.
- 새 코드는 `any` 없이 실제 타입을 쓴다. `no-explicit-any` 는 꺼져 있고 `tsconfig.json` 의 `noImplicitAny` 도 `false` 라 도구가 막아 주지 않는다.
- DB 행 타입은 `src/data/source/db.types.ts` 의 `Tables<>`·`TablesInsert<>`, 도메인 타입은 `src/types.ts` 에서 가져온다.
- 경로 별칭은 `@/*` → `src/*`(`tsconfig.json`).
- 우회 주석 현황은 [docs/ts-nocheck-inventory.md](../ts-nocheck-inventory.md).

## 새 화면을 만들 때 체크리스트

```mermaid
flowchart LR
  A["라우트와<br/>Client 파일"] --> B["화면<br/>공용 부품 + 토큰"] --> C["도메인 훅으로<br/>읽기·저장"] --> D["모바일 연결"] --> E["메뉴·검색 등록"] --> F["pnpm verify"]
```

라우트와 연결

- [ ] `app/dashboard/<이름>/page.tsx` → `<이름>Client.tsx`("use client") → `src/screens/<이름>/<이름>Page.tsx` 구조로 만든다. `useSearchParams` 를 쓰면 Client 에서 `Suspense` 로 감싼다(`app/dashboard/memo/MemoClient.tsx`).
- [ ] 메뉴에 넣을 거면 `src/lib/nav.ts` 의 `NAV_KEYS`, `src/components/Sidebar.tsx` 의 `NAV_GROUPS`, `src/components/SearchOverlay/searchEntries.ts` 의 `PAGE_INDEX` 를 같이 고친다.
- [ ] 모바일에서도 보여야 하면 `src/screens/mobile/navigation.ts` 의 `ROUTES` 와 `src/screens/mobile/MobileApp.tsx`·`src/screens/mobile/tabs/Menu.tsx` 에 연결한다. 모바일은 라우트 page 를 그리지 않는다.

화면

- [ ] 탭 제목은 `src/lib/page-title.ts` 의 `DASHBOARD_TITLES` 에 넣고 `page.tsx` 의 `metadata.title` 로 쓴다(`tests/page-title.test.ts`). 화면 제목(h1)과 같게 한다.
- [ ] 계산·훅·그리기를 나누고, 상태별 화면은 `tests/support/render.ts` 로 확인한다.
- [ ] 제목은 `PageHeader`, 버튼·입력·선택은 `src/components/ui`, 아이콘은 `Icon`.
- [ ] 스타일은 옆에 `<이름>Page.module.css`. 토큰만 쓰고 hex·새 글로벌 클래스 없음. 다크 모드에서 한 번 본다.
- [ ] 첫 렌더에서 `window` 를 읽지 않는다.
- [ ] 빈 상태·오류는 `EmptyState`(모바일 목록은 `MobileListState`).

데이터와 폼

- [ ] 데이터는 `src/data/` 도메인 훅으로만 읽고 쓴다. 화면에서 `supabase` 를 직접 부르지 않는다.
- [ ] 저장·삭제는 `upsert`·`remove` + `useModalAction`/`useSheetAction`. 새 항목에 `id` 없음, 수정은 기존 객체를 펼쳐서.
- [ ] DB 에 없는 필드·상태를 만들지 않는다. 필요하면 [DB](database.md) 의 마이그레이션 절차부터.
- [ ] 플랜으로 막을 기능이면 클라이언트와 DB 트리거를 함께 만든다.

마무리

- [ ] 문구는 해요체, 동작 안 하는 버튼·가짜 수치 없음, 미구현은 "준비중".
- [ ] `pnpm verify` 통과(lint 경고 0 포함). 레이아웃·상호작용이 바뀌면 e2e 도 본다([테스트](testing.md)).
- [ ] 스펙 [docs/redesign-2026-12.md](../redesign-2026-12.md)의 해당 화면 절과 어긋나지 않는지 확인한다.

## 관련 문서

- [아키텍처](architecture.md) — 요청 흐름, 데이터 레이어, 상태 관리
- [기능별 가이드](features.md) — 화면·기능 단위 설명
- [테스트](testing.md) — `pnpm test`·e2e 작성과 실행
- [시작하기](getting-started.md) — `pnpm dev:demo` 로 화면 띄우기
- [DB](database.md) — 스키마와 매퍼
- [docs/redesign-2026-12.md](../redesign-2026-12.md) — 토큰·공용 컴포넌트·화면별 규칙의 원본
- [docs/ts-nocheck-inventory.md](../ts-nocheck-inventory.md) — 타입 우회 현황
