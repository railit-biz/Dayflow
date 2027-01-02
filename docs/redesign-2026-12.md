# Dayflow UI/UX 리디자인 명세 (2026-12)

> 작성일: 2026-12-14 · 마지막 갱신: 2026-12-29
> UI 의 **단일 기준**이다. 토큰(§3)·공용 컴포넌트(§4)·화면별 구성(§5)은 지금 코드에 맞춰 두었다. §1·§6·§8.6·§9 는 처음 작업 때의 기록이다.
> 화면을 계산·훅·그리기로 나누는 규칙은 [프론트 규칙](wiki/frontend.md#화면을-나누는-방법), 코드 위치는 [기능별 가이드](wiki/features.md)에 있다.

## 0. 한 줄 방향

**종이 책상 브랜드는 유지하되, 돈 흐름을 첫 화면 맨 위로, 메모는 보드로.**
장식(테이프·노이즈·손글씨 부제·이모지)은 걷어내고 위계를 세운다. 종이 감성은 스티커 메모와 로고, 형광펜 한 줄에만 남긴다.

## 1. 점검에서 확인한 문제 (2026-12-14, 데모 모드 실행 + 코드 대조)

| # | 문제 | 근거 |
|---|---|---|
| A1 | 홈에서 돈이 가장 아래 | 홈 높이 2,719px. 가계부 요약은 스티커·도구 카드·타이머 3개 다음(약 1,800px 지점) |
| A2 | 다크모드에서 홈 깨짐 | 스티커 영역이 밝은 배경 + 밝은 글자. 하드코딩 색이 토큰을 안 탐 |
| A3 | 모바일: 닫힌 시트로 포커스 진입 | Tab 포커스가 숨은 시트 버튼으로 들어가고 `.dfm` 이 722px 스크롤됨. 시트 7개가 항상 마운트 |
| A4 | 하드코딩 문구 | `Shell.tsx` Topbar "좋은 아침이에요 … 4개의 일정과 1개의 포모도로", `LedgerPage.tsx` "2026년 11월 · 4주차", `TxnModal.tsx`·`EventModal.tsx` 의 "⚡ B+C" 배지 |
| A5 | 거래내역 전량 렌더 | 276건 → 페이지 높이 25,869px, 페이징 없음. 필터 칩 4줄 |
| A6 | 가계부/거래내역 중복 | 두 메뉴가 같은 데이터의 요약/목록을 나눠 보여줌 |
| A7 | PC 구독 추가가 모바일 시트 | `app/dashboard/subs/SubsClient.tsx` 가 `mobile/sheets/AddSubSheet` import |
| A8 | 스타일 값 미통제 | 글자 크기 42종, 모서리 25종, hex 640곳, 인라인 style 1,110곳. 캡션색 `#8a8479` 대비 3.6:1 |
| A9 | 한글 폰트 미지정 | Plus Jakarta Sans 에 한글 없음 → OS 기본 폰트 |
| A10 | 모바일에 메모 없음 | 탭·메뉴 어디에도 메모 진입점 없음 |
| A11 | 사이드바 잘림 | 2줄 내비 항목 때문에 높이 900px 에서 마지막 항목이 잘림 |
| A12 | 데모 시드가 과거 고정 | 시드가 2025-06~2026-05 라 이번 달 수치가 전부 ₩0 |
| A13 | 설정 아바타 깨짐 | 프로필 섹션 아바타 대체 문자가 사각형 좌상단에 붙음 |

## 2. 범위 원칙 (모든 작업자 공통)

- **기능을 없애지 않는다.** 위치와 모양만 바꾼다. 옮기는 기능은 §5 에 적힌 자리로.
- **새 도메인·스키마·API 를 만들지 않는다.** 없는 기능의 메뉴·버튼을 만들지 않는다.
- **데이터 레이어(`src/data`, `src/server`, `supabase/`)는 건드리지 않는다.** 예외는 §6 에 명시한 작업뿐.
- 새 글로벌 클래스 금지. 화면 스타일은 컴포넌트 옆 `*.module.css`. 색·크기는 §3 토큰만 쓴다(hex 직접 금지, 인라인 style 은 동적 값에만).
- UI 문구는 한국어 해요체, 기존 톤. 이모지를 UI 글리프로 쓰지 않는다(아이콘은 `Icon` 컴포넌트).
- 클릭 요소는 실제 `<button>`/`<a href>`. 터치 타깃 44px 이상(모바일), PC 는 최소 36px.

## 3. 디자인 토큰

`src/styles/styles.css` 의 `:root` / `body.dark` 가 단일 원천. 기존 변수명은 별칭으로 유지해 기존 화면이 자동으로 따라오게 한다.

### 3.1 색

| 토큰 | 라이트 | 다크 | 용도 | 기존 별칭 |
|---|---|---|---|---|
| `--paper` | `#F6F3EC` | `#171614` | 페이지 바탕 | `--bg` |
| `--surface` | `#FFFDF8` | `#1F1E1B` | 카드, 입력 | `--card`, `--card-elev` |
| `--sunken` | `#EFEBE1` | `#2A2824` | 트랙, 세그먼트 바탕, 칩 | `--bg-paper` |
| `--line` | `#E4DFD2` | `#34312C` | 구분선, 카드 테두리 | `--line` |
| `--line-strong` | `#CFC8B6` | `#4A463F` | 강조 구분선 | `--line-strong` |
| `--control-line` | `#8A8272` | `#7B7468` | 입력·버튼 테두리 | — |
| `--success` | `#286640` | `#8DD7A4` | 성공 안내 | — |
| `--warning` | `#875400` | `#EFC26B` | 주의 안내 | — |
| `--ink` | `#1D1B16` | `#F2EEE4` | 본문, 지출 금액, 주 버튼 바탕 | `--ink`, `--accent` |
| `--ink-2` | `#55514A` | `#C9C3B6` | 보조 글 | `--ink-soft` |
| `--ink-3` | `#6E695F` | `#A09A8D` | 캡션·라벨 (대비 4.5:1 이상) | `--ink-mute` |
| `--on-ink` | `#FFFDF8` | `#171614` | 주 버튼 글자 | — |
| `--highlight` | `var(--yellow)` | 동일 | 형광펜, 선택 칩, D-day 배지 | `--yellow` (포인트 컬러 설정이 런타임에 바꿈) |
| `--on-highlight` | `#1D1B16` | `#1D1B16` | 형광·스티커 위 글자 (다크에서도 어두운 색) | — |
| `--income` | `#2456C7` | `#7FA8F5` | 수입·입금 | — |
| `--alert` | `#B73B0C` | `#F0895A` | 예산 초과, 삭제 | `--red` |
| `--pink` / `--blue` | `#FFC1CE` / `#B9DCEC` | 동일 | 스티커 메모 전용 | 기존 유지 |
| `--cat-work` | `#B73B0C` | `#F0895A` | 일정 분류 업무 | — |
| `--cat-me` | `#E89AAC` | 동일 | 일정 분류 개인 | — |
| `--cat-body` | `#8EC0D6` | 동일 | 일정 분류 운동 | — |
| `--cat-money` | `#3F8A56` | `#8DD7A4` | 일정 분류 금융 | — |
| `--cat-etc` | `#55514A` | `#A09A8D` | 일정 분류 기타 | — |

- 일정 색은 `eventColor(event)`(`src/lib/categories.ts`)로 고른다. 화면에서 `event.color` 를 직접 읽지 않는다. 개인·운동은 밝은 바탕에서 대비가 낮아 점으로만 쓰고 분류 이름을 함께 적는다.
- 라이트 화면 안의 어두운 구역은 `data-theme="dark"` 를 붙인다. 그 요소가 `background: var(--paper); color: var(--ink)` 를 직접 준다.

- 지출 금액은 `--ink` + `−` 기호, 수입은 `--income` + `+` 기호. 색만으로 구분하지 않는다.
- `--green` 은 남겨 두되 신규 사용 금지. 포인트 컬러 4종(yellow/coral/mint/lilac)은 그대로 `--yellow` 를 바꾼다.
- 포커스: 버튼과 줄은 2px 테두리를 2px 띄운다. 입력칸은 이미 테두리가 있으므로 따로 두르지 않고 테두리 색만 `--ink` 로 진하게 한다. 스티커, 메모 제목처럼 테두리가 없는 칸은 커서만 보인다. 어느 쪽이든 `outline: 2px solid transparent` 를 남겨 고대비 모드에서는 보이게 한다(`e2e/field-focus.spec.ts`).
- 그림자: 카드는 테두리만(그림자 없음). 떠 있는 것(모달·시트·스티커)만 `--shadow-md` / `--shadow-paper`.
- 바탕의 노이즈 텍스처·방사형 그라디언트 제거.

### 3.2 글자

- 본문 폰트: **Pretendard** 한 벌(`--font-sans`). 숫자는 `font-variant-numeric: tabular-nums`.
- `--mono` 는 금액 표시에 쓰이고 있으므로 sans + 고정폭 숫자로 바꾸고, 진짜 고정폭이 필요한 곳(코드, kbd)은 `--code`.
- 손글씨(`--hand`, Gaegu)는 **로고(`Brand`)에만**. 스티커 메모도 본문 글꼴을 쓴다(계정·명령어 같은 내용이 읽혀야 해서 2026-12-15 에 바꿈). 페이지 제목 옆 손글씨 부제는 전부 제거.

| 토큰 | 크기/굵기 | 용도 |
|---|---|---|
| `--text-hero` | 56 / 700, 자간 −0.03em | 홈의 핵심 숫자 하나 |
| `--text-2xl` | 36 / 700, 자간 −0.02em | 상세 패널·모바일 핵심 숫자 |
| `--text-xl` | 24 / 700, 자간 −0.01em | 화면 제목 |
| `--text-lg` | 18 / 700 | 모달·시트 제목 |
| `--text-md` | 15 / 600 | 카드 제목 |
| `--text-base` | 14 / 400–600 | 본문, 표 |
| `--text-sm` | 13 / 400 | 보조 설명 |
| `--text-xs` | 12 / 600 | 라벨, 배지 |

### 3.3 모서리 · 간격

- 모서리: `--radius-sm` 8 (작은 버튼, 배지) · `--radius-md` 12 (버튼, 입력, 작은 카드) · `--radius-lg` 16 (카드) · `--radius-pill` 999 (스위치, 점, 아바타).
- 간격: 4 · 8 · 12 · 16 · 20 · 24 · 32 (`--space-1` … `--space-7`). 카드 안쪽 24, 카드 사이 20.

## 4. 공용 컴포넌트 (`src/components/ui/`)

화면 작업자는 아래를 가져다 쓴다. 없는 변형이 필요하면 화면 쪽 module.css 로 해결하고 보고한다.

| 컴포넌트 | 요약 |
|---|---|
| `Button` | `variant: "primary" \| "secondary" \| "ghost" \| "danger"`, `size: "lg"(52px) \| "md"(44px) \| "sm"(36px)`, 실제 `<button>`; `href` 주면 `<a>` |
| `IconButton` | 정사각 44/36px, `aria-label` 필수 |
| `Segmented` | `options`, `value`, `onChange`. `role="group"` + `aria-pressed` |
| `Chip` | 선택형 버튼. 테두리 없이 `--sunken` 으로 옅게 채운 둥근 네모이고, `selected` 면 `--highlight` 바탕 + 굵은 글자. 거래 분류는 그림 타일 `TxnCategoryPicker` 를 쓴다 |
| `Card` | `--surface` + 1px `--line` + `--radius-lg`, `padding` prop |
| `PageHeader` | 제목(`h1`, `--text-xl`) + 선택적 보조줄(`subPlacement: "above" \| "inline" \| "below"`) + 우측 액션 슬롯. 손글씨 부제 없음 |
| `Amount` | `value`, `type: "in" \| "out"`, 기호·색·고정폭 숫자·`₩` 표기 일괄 처리 |
| `Badge` | 작은 라벨(`결제`, `입금`, D-day). `tone: "neutral" \| "highlight" \| "income" \| "alert" \| "soon"` |
| `Field` | `label` + 입력 슬롯 + 오류 문구. 44px 높이. 모바일 시트는 `labelPosition="inside"`(48px), 큰 금액은 `size="lg"`(60px) |
| `EmptyState` | 제목 + 한 줄 설명 + 선택적 액션 |
| `SegmentedNav` | 주소로 나뉘는 탭 한 줄. 링크 + `aria-current="page"`, 좁으면 가로 스크롤 |
| `TextLink` | 밑줄 글자 링크(`--text-sm`, `--ink-2`). 터치 기기에서 누르는 자리 44px |
| `Notice` | 알림 한 줄(최소 52px). `tone: "neutral" \| "alert"`, `icon`, `action` |
| `ProgressBar` | 비율 막대 12px/`thin` 8px. `tone: "normal" \| "near" \| "over" \| "muted"`, `marker`(경과선), `mark`(예산 지점) |
| `StackedBar` | 전체를 몫으로 나눈 막대. 이름과 금액을 적은 범례를 함께 둔다 |
| `Switch` | 44×26. 켜짐은 `--ink` 바탕 + `--highlight` 손잡이, 다크는 `--on-ink` 손잡이(밝은 바탕에 노랑이 묻혀서) |
| `Checkbox` | 진짜 체크박스 + 글자. 줄 전체 44px |
| `RowList` · `Row` | 카드 안 줄 목록. 구분선은 줄 안쪽 여백 안에만 |
| `KeyValueList` | 이름–값 `<dl>` |
| `Table` | 실제 표. 줄 52/`compact` 44, 머리 40, 좁으면 표만 스크롤 |
| `Avatar` · `Dot` · `Marker` · `DoneMark` | 사용자 원 · 색 점 · 형광펜 · 완료 체크 원 |

`src/components/` 의 `Brand`(로고), `Paper`(점 무늬 판·스티커 종이), `ConfirmActions`(목록 줄의 확인 묶음), `billing/PlanComparison`(무료·Pro 비교표)도 함께 쓴다.

예산 상태는 `budgetUsage(쓴 돈, 예산)`(`src/lib/budget-status.ts`) 하나로 정한다. 85%부터 "거의 다 썼어요", 쓴 돈이 예산 이상이면 "초과".

공용 부품과 화면 부품은 props 만 받아 그리고, 상태·저장·조회는 훅이나 부르는 쪽에 둔다. 상태별 문구와 역할은 `tests/support/render.ts` 로 확인한다.

## 5. 정보 구조와 화면별 명세

### 5.1 PC 셸 (`src/components/Shell.tsx` 가 내보내는 `AppFrame`·`Sidebar`·`Topbar`·`Loading`, `app/dashboard/layout.tsx`)

- 사이드바 내비는 **한 줄 항목**(44px, 아이콘 + 라벨). 보조 설명 줄 제거.
  - 홈
  - 머니: 거래(`/dashboard/txns`), 정기구독
  - 일상: 캘린더, 메모
  - 도구: 연봉 계산기, 대출 이자 계산기, (플래그 켜진 경우) 이미지 자르기, 이미지 → PDF. 이미지 도구로 가도 사이드바는 그대로다
- "가계부" 항목은 없앤다. `/dashboard/ledger` 는 `/dashboard/txns` 로 리다이렉트.
- 하단: 사용자 행(아바타·이름·플랜) + 환경설정 + 로그아웃. 무료 플랜 로그인 사용자에게만 Pro 안내 카드(설정의 계정 탭으로 이동, 가격은 `src/lib/payments/pricing.ts` 에서 읽음).
- 높이 700px 에서도 내비가 잘리지 않아야 한다(넘치면 내비 영역만 스크롤).
- 초기 로딩 화면은 로고 + 뼈대(스켈레톤).

### 5.2 홈 (`src/screens/home/`)

위에서부터:

1. **상단 줄**(`Topbar`): 날짜 + 예산 상태에 따른 제목("이번 달은 예산 안쪽이에요" / "예산이 얼마 안 남았어요" / "이번 달 예산을 다 썼어요" / "이번 달 예산을 넘었어요", 거래나 급여 기록이 없으면 "오늘도 차근차근 적어봐요"). 오른쪽은 빠른 기록 입력(Enter → 빠른 기록 모달에 내용 전달), 검색(⌘K), 집중 타이머(누르면 타이머 3종 팝오버), 위젯 편집, 테마 버튼.
2. **두 단 배치**(`HomeGrid`): 넓은 단과 좁은 단(2:1)이 따로 쌓인다. 카드는 내용만큼만 길어지고 옆 카드 높이에 맞추지 않는다.

   | 넓은 단 | 좁은 단 |
   |---|---|
   | `BudgetHero` | `Upcoming` |
   | `DeskBoard` | `Checklist` |
   | `RecentTxns` | `MiniCalendar`(설정에서 켠 경우) |

   - 순서와 숨김을 바꾸면 단마다 정한 순서로 쌓는다. 화면 읽기와 Tab 이동은 단과 상관없이 정한 순서를 따른다. 맨 앞 위젯이 있는 단이 왼쪽이다. 한쪽만 켜면 그 단이 전체 폭을 쓰고(좁은 카드는 둘씩), 창이 1180px 이하면 정한 순서대로 한 줄로 쌓는다.
   - `BudgetHero`: 남은 예산(= 이번 달 급여 − 지출, 이 화면의 형광펜 하나), 월급일까지 D-day, 오늘의 예산, 사용률 막대 + "오늘" 표시(이번 달 경과율), 분류별 지출 상위 5, 수입·지출·고정비(활성 구독의 월 환산 합계).
   - `Upcoming`: 앞으로 14일의 일정 + 구독 결제일 + 다음 월급일을 날짜순으로 최대 6줄.
   - `Checklist`: 끝낸 일은 맨 아래에 접어 둔다.
   - `RecentTxns`: 최근 5건, 실제 `<table>`, "전체 거래" 링크.
3. **`DeskBoard` "내 보드"**: 스티커 메모(무료 3장·Pro 12장) · 오늘의 한 줄(daily-log) · 자주 쓰는 정보(pinned-info)를 카드 하나 안의 점 무늬 판에 붙여 둔다. 따로 떨어진 카드로 나누지 않는다(한 판에 모여 있는 밀도가 이 영역의 성격이다).
   - 자주 쓰는 정보는 줄 노트에 한 줄씩 적는다. 줄마다 앞에 무채색 핀을 두고, 추가와 고치기도 상자 없이 그 줄에 바로 적는다. 남는 자리에는 빈 줄을 긋는다(PC). 비워 두고 나가면 지워진다. 지우면 아래에 "되돌리기"가 나온다.
   - 오늘의 한 줄은 줄 노트 모양 종이에 바로 적는다(상자 안에 상자를 두지 않는다). 포커스하면 네모 대신 노트 줄이 진해진다. 기분은 얼굴 그림(`MoodFace`)으로 고르고 고른 얼굴만 노랗게 채운다. 모바일은 일반 입력 상자를 쓴다.
   - 모바일은 홈 탭 끝에 `DailyLogCard` · `PinnedInfoCard` 를 카드로 둔다.
4. **위젯 편집**(`WidgetEditor`): 상단 버튼이 모달을 연다. 모달은 홈을 줄인 모양(`WidgetBoard`)이라 놓인 자리가 홈의 자리다. 카드를 끌거나 화살표로 같은 단 안에서 옮기고, 두 단의 자리는 "왼쪽·오른쪽 바꾸기"로만 바뀐다. 숨긴 위젯은 아래 모인다. 무료면 같은 버튼이 Pro 안내를 연다. 모바일은 홈 맨 아래에서 펼친다.

- 홈에 도구 홍보 카드를 두지 않는다(사이드바와 중복).

### 5.3 거래 (`src/screens/txns/`, `src/screens/ledger/`)

- 가계부 + 거래내역은 `/dashboard/txns` 하나다.
- 머리: 제목 "거래" + 월 이동(‹ 2026년 12월 ›) + 액션(CSV 내보내기, 거래 가져오기, ＋ 기록 추가).
- **탭 다섯 개**를 PC 는 `SegmentedNav`(모바일은 §5.6)로 두고 주소로 나눈다(`txnTabs.ts`). 달·필터·쪽은 탭을 옮겨도 남는다.

  | 탭 | 주소 | 구성 |
  |---|---|---|
  | 내역 | `/dashboard/txns` | 합계 카드 → 알림 줄(예산 초과, 정기결제 후보) → 목록 카드 + 상세 카드 |
  | 분석 | `?tab=analysis` | 합계 카드 → 소비 리포트 + 월별 추이 → 분류별 지출 + (Pro 분류 비교 / 무료 안내 카드) → Pro 연간 분석 |
  | 예산 | `?tab=budget` | 왼쪽 예산 목록, 오른쪽 추가·수정 폼 |
  | 저축 목표 | `?tab=goals` | 왼쪽 목표 목록, 오른쪽 추가·수정 폼 |
  | 반복 · 자동 분류 | `?tab=auto` | 왼쪽 반복 거래와 정기결제 후보, 오른쪽 자동 분류 규칙 |

- 합계 카드: 남은 돈(가장 크게) / 수입 / 지출 / 건수. 내역과 분석 탭에만 있고 고른 달 기준이다.
- 목록: 필터 한 줄(유형 세그먼트, 분류 선택, 검색) → `<table>`(날짜·내역·분류·금액, 같은 날은 날짜 한 번만) → 쪽 나누기(12건).
- 예산은 보고 있는 달과 상관없이 늘 이번 달이다. 그래서 예산 초과 알림은 이번 달을 볼 때만 내역 탭에 띄운다.
- 예산·저축 목표는 무료 한도가 차면 추가 폼 자리에 안내 카드(`LimitCard`)를 둔다. 한도 안의 항목은 계속 고칠 수 있다.
- 가져오기 모달은 단계마다 폭이 다르다(붙여넣기 560 · 미리보기 1040 · 결과 440). 미리보기는 확인이 필요한 거래와 그대로 가져올 거래를 나눈다.

### 5.4 메모 (`src/screens/memo/`)

- 머리(메모 수·마지막 편집, 빠른 검색, 새 메모) 아래 왼쪽에 폴더·태그(폭 184), 그 옆 카드 하나 안에 목록(290)과 편집기.
- 편집기는 PC 가 서식·동작 줄 → 제목 → 본문 → 상태 순서, 모바일은 제목 → 본문 → 상태 → 서식 순서로 서식 줄이 키보드 바로 위에 붙는다.
- 에디터는 `src/screens/memo/MemoEditor.tsx` 를 PC·모바일이 함께 쓴다.
- 빠른 검색은 전체 검색(⌘K)과 같은 틀(`SearchFrame`)이다.
- 처음 계획에 있던 자유 배치 "보드 보기"는 만들지 않았다.

### 5.5 정기구독 · 캘린더 · 설정 · 계산기 · 이미지 도구

- 정기구독: 다음 결제 + 앞으로 7일(날짜마다 두 건까지 이름) 카드와 매달 나가는 돈 카드 → 구독 표(결제일·금액·이름순). 일시정지한 구독은 늘 뒤에 둔다. 추가·수정은 `SubFormModal` 하나.
- 캘린더: 달력 카드(아래에 분류 범례) + 고른 날 카드(280). 오늘은 "오늘" 배지, 고른 날은 테두리.
- 설정: 왼쪽 검색·섹션 목록(200) + 오른쪽 카드. 바로 저장되는 것은 `Switch`·`Chip`, 아직 없는 것은 섹션 맨 아래 `ComingSoonCard` 에 모은다. 계정 · 결제는 현재 플랜 → 무료·Pro 비교표(무료일 때만) → 결제 내역.
- 연봉·대출 계산기: 왼쪽 입력, 오른쪽 결과. 대출은 아래에 상환표(처음 8회차). 나눈 막대(`StackedBar`)에는 금액을 적은 범례를 함께 둔다.
- 이미지 도구: 비로그인은 공개 머리줄, 로그인하면 사이드바. 편집 화면은 왼쪽 미리보기, 오른쪽 설정(320). 모바일은 저장 줄을 아래에 고정한다.

### 5.6 모바일 (`src/screens/mobile/`)

- 탭: **홈 / 거래 / ＋ / 캘린더 / 메모**. 구독·결제 알림·월급일·테마·도구·프로필은 상단 오른쪽 프로필 버튼의 "내 메뉴"에 있다.
- 홈: 남은 예산 카드 → 다가오는 일(최대 6줄. 월급일까지 PC 와 같은 계산) → 최근 거래(3건) → 스티커 한 줄 → 오늘 할 일 → 오늘의 한 줄 → 자주 쓰는 정보.
- 거래: 맨 위 칩 한 줄(`ChipNav`)로 PC 와 같은 다섯 보기를 나눈다. 주소도 같은 `?tab=` 이다.
  - 내역·분석 위에 월 이동(`MonthNavigation`)이 있고 두 보기가 같은 달을 본다. 다른 달이면 "이번 달" 버튼이 나온다.
  - 내역: 고른 달 요약(이번 달은 남은 예산, 급여 기록이 없거나 다른 달이면 지출) → 예산 초과 알림 → 거르기 칩과 날짜별 목록. 날짜 묶음은 "더 보기"로 늘리고, 그 달을 다 보면 기록이 있는 앞선 달로 이어 준다.
  - 분석: 소비 리포트 → 분류별 지출 → 월별 흐름 → 정기결제 후보 알림 → Pro 분석(무료는 안내). 고른 달을 보여 준다.
  - 예산 · 저축 목표 · 반복 · 자동 분류: 목록이 먼저다. 추가 폼은 버튼 뒤에 접어 두고, 수정 폼은 그 항목 안에서 연다. 폼은 한 번에 하나만 연다. 무료 한도 안내를 누르면 업그레이드 시트가 열린다.
- 계산기: PC 와 같은 화면에 `SubHeader` 머리줄(뒤로 + 제목)만 바꿔 쓴다.
- 캘린더: 날짜 칸에는 분류 색 점(세 개까지), 아래에 고른 날의 일정.
- 빠른 기록 시트: 유형 세그먼트 → 한 줄 입력 → 해석 결과(금액 + 분류·날짜. 분류와 날짜는 누르면 그 자리에서 고친다) → 자주 쓰는 기록 → 자세히 입력 / 저장.
- 입력 시트(거래·일정·구독)와 거래 탭 안의 추가 폼: 칸마다 테두리를 두르지 않고 카드 하나 안에서 얇은 줄로 나눈다(`sheets/fields.module.css` 의 `rows`). 값은 같은 자리에서 시작한다.
  - 거래: 유형 → 금액·내용 → 분류 → 날짜·시간·받는 분·메모
  - 일정: 빠르게 적기 → 제목·날짜·하루 종일·시작·끝 → 분류 → 반복 → 장소·메모
  - 구독: 자주 쓰는 서비스 → 매월/매년 → 이름·금액·결제일 → 분류
- 시트는 **열릴 때만 마운트**한다(닫히는 애니메이션이 끝나면 지운다).
- 메모 탭: 스티커 줄 → 폴더 칩 + 고정 먼저 정렬된 목록 → 메모를 열면 `MemoEditor` 재사용.
- 업그레이드 시트에는 무료·Pro 비교표(`PlanComparison` 의 `layout="compact"`)를 둔다.

### 5.7 랜딩 · 인증

- 랜딩(`src/screens/landing/`): 머리 → 첫 화면(홈 예시) → 기능 → 체험(`#demo`) → 미리보기 → 요금(`#pricing`, 무료·Pro 두 카드와 해지·환불 안내) → FAQ → 시작 안내 → 바닥글. 늘 라이트다.
  - 앱에 있는 기능만 적는다. 이용자 수·후기·절약 비율·걸리는 시간을 약속하지 않는다. 예시 금액은 `sample.ts` 에만 두고 서로 맞아야 한다(`tests/landing.test.ts`).
- 로그인·가입(PC): 왼쪽 어두운 소개 구역(`data-theme="dark"`) + 오른쪽 폼. 비밀번호 찾기는 왼쪽에 네 단계를 보여 준다. 모바일은 폼만 둔다. 폼 내용(`LoginForm`·`SignupForm`·`RecoveryRequest`·`RecoveryReset`)은 PC·모바일이 같다.

## 6. 데이터 관련 예외 작업

- 데모 시드(`src/data/*.ts` 의 seed 생성부)를 **오늘 기준 최근 12개월**로 굴린다. mock 모드에만 영향. 타입·저장 로직은 그대로.

## 7. 검증

- 게이트: `pnpm verify` (typecheck + lint + test + build) 초록.
- 화면 확인: `pnpm dev:demo`로 시드 데이터를 띄우고 `/dashboard`에서 라이트·다크, 1440px·390px 확인.

## 8. 토큰·공용 컴포넌트 사용법

토큰·글꼴, 공용 컴포넌트, PC 셸을 쓰는 방법이다. 이 절의 이름·props 를 그대로 쓴다. §8.2 에 없는 새 부품(`Switch`·`Table` 등)의 props 는 `src/components/ui/` 의 타입을 본다.

### 8.1 토큰과 글꼴

## 글꼴 결정
- Pretendard 적용 성공 (npm pretendard@1.3.9). app/layout.tsx 가 패키지의 `pretendardvariable-dynamic-subset.css` 를 불러와 화면에 나온 글자의 조각만 받고, `--font-sans` 는 app/fonts.module.css 에서 정합니다. Noto_Sans_KR 대체는 쓰지 않았습니다.
- `--font-hand` 는 Gaegu, `--font-mono` 는 JetBrains Mono(둘 다 preload:false). html 에 주입되는 변수명은 그대로입니다.
- CSS 에서 쓰는 이름은 다음과 같습니다.
  - `--sans`: 본문. Pretendard 다음에 Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui 순으로 대체합니다.
  - `--hand`: 손글씨. 로고에만 씁니다(스티커 메모는 본문 글꼴).
  - `--code`: 진짜 고정폭이 필요한 곳에만 씁니다.
  - `--mono`: 레거시. 이제 `var(--sans)` 와 같습니다. 숫자 고정폭은 body 의 `font-variant-numeric: tabular-nums` 상속으로 처리합니다. 신규 코드는 --sans 를 쓰세요.

## 색 토큰 (라이트 / 다크)
- `--paper` #F6F3EC / #171614: 페이지 바탕
- `--surface` #FFFDF8 / #1F1E1B: 카드, 입력, 모달
- `--sunken` #EFEBE1 / #2A2824: 트랙, 세그먼트 바탕, 칩, 배지 바탕
- `--line` #E4DFD2 / #34312C: 구분선, 카드 테두리
- `--line-strong` #CFC8B6 / #4A463F: 강조 구분선
- 입력·버튼 테두리는 `--control-line`, 성공 안내는 `--success`, 주의 안내는 `--warning`을 씁니다.
- `--ink` #1D1B16 / #F2EEE4: 본문, 지출 금액, 주 버튼 바탕
- `--ink-2` #55514A / #C9C3B6: 보조 글
- `--ink-3` #6E695F / #A09A8D: 캡션·라벨 (대비 4.5:1 이상)
- `--on-ink` #FFFDF8 / #171614: --ink 바탕 위 글자. 바탕을 --income 이나 --alert 로 채운 버튼·배지 위 글자도 이걸 씁니다.
- `--highlight` = var(--yellow): 형광펜, 선택 칩, D-day 배지. 포인트 컬러 런타임 변경을 따라갑니다.
- `--on-highlight` #1D1B16 (다크도 같음): 형광·스티커(yellow/pink/blue/highlight) 위 글자. 스티커 안에서 var(--ink) 를 쓰면 다크에서 밝아지니 반드시 이걸 쓰세요.
- `--income` #2456C7 / #7FA8F5: 수입·입금 (+ 기호와 함께)
- `--alert` #B73B0C / #F0895A: 예산 초과, 삭제
- `--yellow` #FFE27A: 실제 값. src/hooks/useBodyTheme.ts 가 html 인라인으로 덮어씁니다.
- `--yellow-edge`, `--pink`, `--pink-edge`, `--blue`, `--blue-edge`, `--tape`, `--tape-edge`: 스티커 전용. 다크에서도 같은 값입니다.
- `--green`: 레거시. 신규 사용 금지입니다.
- `--scrim` rgba 45% / 60%: 모달·시트 뒤에 까는 막

## 기존 이름 별칭 (`:root, body` 에 선언, 다크 자동 추종)
- `--bg` → --paper
- `--bg-paper` → --sunken. 예전보다 어두운 쪽으로 바뀝니다.
- `--card`, `--card-elev` → --surface
- `--ink-soft` → --ink-2
- `--ink-mute` → --ink-3
- `--accent` → --ink
- `--red` → --alert
- `--highlight` → --yellow
- `--ink`, `--line`, `--line-strong` 은 원래부터 정식 이름입니다.

## 그림자 (떠 있는 것만, 카드에는 쓰지 않음)
- `--shadow-sm`: 세그먼트 선택 칸
- `--shadow-md`: 팝오버, 보드 위 메모 카드
- `--shadow-paper`: 스티커
- `--shadow-lift`: 모달·시트

다크에서는 검정 계열로 다시 정의했습니다.

## 글자 (§3.2)
- 크기
  - `--text-hero` 56: 700 + `--tracking-hero` -0.03em
  - `--text-2xl` 36: 700 + `--tracking-2xl` -0.02em
  - `--text-xl` 24: 700 + `--tracking-xl` -0.01em
  - `--text-lg` 18: 700
  - `--text-md` 15: 600
  - `--text-base` 14: 400–600
  - `--text-sm` 13: 400
  - `--text-xs` 12: 600
- 굵기: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600, `--weight-bold` 700
- 행간: `--leading-tight` 1.1 (hero·2xl 숫자), `--leading-snug` 1.3 (제목), `--leading-normal` 1.5 (본문)
- body 의 font-size·line-height 는 일부러 바꾸지 않았습니다(UA 기본 16px / normal). 화면 쪽에서 `font-size: var(--text-base)` 를 직접 지정하세요.

## 모서리·간격 (§3.3)
- 모서리: `--radius-sm` 8, `--radius-md` 12, `--radius-lg` 16, `--radius-pill` 999px. 기존 md 14 → 12, lg 22 → 16 으로 값이 바뀌었습니다.
- 간격: `--space-1` 4, `--space-2` 8, `--space-3` 12, `--space-4` 16, `--space-5` 20, `--space-6` 24, `--space-7` 32. 카드 안쪽은 --space-6, 카드 사이는 --space-5 입니다.

## 남아 있는 글로벌 클래스
- 화면이 쓰는 것은 모달 틀(`.modal-head`·`.modal-body`·`.modal-foot`)뿐입니다. `.modal` 은 --radius-lg, --shadow-lift 이고 머리 제목은 h2·h3 모두 같은 모양입니다.
- `.field`, `.seg`, `.cat-chip`, `.color-chip`, `.section-h`, `.row`, `.muted`, `.tag` 는 정의만 남아 있고 쓰는 화면이 없습니다. 새로 쓰지 않습니다.
- 다크에서는 `color-scheme: dark` 입니다. 그래서 글자색을 지정하지 않은 button·input 은 글자가 밝아집니다. 밝은 바탕(스티커·형광) 위 컨트롤은 color 를 꼭 명시하세요.

### 8.2 공용 컴포넌트 (`src/components/ui`)

Import everything from one path: `import { Button, IconButton, Segmented, Chip, Card, PageHeader, Amount, formatAmount, MINUS_SIGN, Badge, Field, EmptyState } from "@/components/ui";`. Each Props type is exported too, e.g. `import type { ButtonProps } from "@/components/ui"`. Every component merges a `className` prop and passes the remaining native props to its root element. Button, IconButton, Chip and Segmented also pass `ref` through.

1) Button — <button type="button"> by default, or next/link <a> when href is given
  variant?: "primary" | "secondary" | "ghost" | "danger"   (default "secondary")
  size?: "lg" | "md" | "sm"   (52 / 44 / 36px, default "md")
  block?: boolean   (full width)
  children?: ReactNode; className?: string
  + button props (onClick, disabled, type="submit", aria-*, ref ...), or href: string + anchor props (target, rel ...; no disabled)
  Looks: primary = --ink fill with --on-ink text. secondary = --surface with 1px --control-line border and --ink text. ghost = no border, --ink-2 text, --sunken on hover. danger = secondary look with --alert text. md is --radius-md; sm is --radius-sm. Icon-plus-text works directly (gap 8px).

2) IconButton — square
  "aria-label": string   (required, enforced by the type)
  children: ReactNode   (the icon, e.g. <Icon name="search" />)
  size?: "md" | "sm"   (44 / 36px, default "md")
  variant?: "secondary" | "ghost"   (with border / without, default "secondary")
  className?: string; + button props, or href: string + anchor props
  aria-pressed={true} gives the pressed look (--sunken background).

3) Segmented — "use client", generic T extends string | number
  options: ReadonlyArray<{ value: T; label: ReactNode; disabled?: boolean }>
  value: T; onChange: (value: T) => void   (not called when the selected item is clicked again)
  "aria-label": string  or  "aria-labelledby": string   (one is required)
  size?: "lg" | "md" | "sm"   (item 44 / 38 / 30px, track = item + 6px, default "md")
  block?: boolean   (full width, items share it equally); disabled?: boolean; className?: string; + div props
  Example: <Segmented aria-label="유형" value={type} onChange={setType} options={[{value:"all",label:"전체"},{value:"out",label:"지출"},{value:"in",label:"수입"}]} />

4) Chip — soft rounded <button type="button">
  selected?: boolean   (true/false sets aria-pressed; leaving it out makes a plain button)
  size?: "md" | "sm"   (40 / 36px, default "md"; md keeps a 44px hit area)
  current?: boolean   (the view being shown: aria-current="page"; do not combine with selected)
  children?: ReactNode; className?: string; + button props
  No visible border; --sunken fill. Selected = --highlight background, --on-highlight text, weight 700.

5) Card — --surface, 1px --line, --radius-lg, no shadow
  as?: "div" | "section" | "article" | "aside" | "li"   (default "div")
  padding?: "none" | "sm" | "md" | "lg"   (0 / 16 / 24 / 32px, default "md" = 24)
  heading?: ReactNode   (card title, 15/600)
  headingLevel?: 2 | 3   (default 2)
  actions?: ReactNode   (right side of the header row, e.g. a "전체 거래" link)
  touchHead?: boolean   (mobile card header, 44px high so its link is easy to tap)
  children?: ReactNode; className?: string; + HTML props
  The prop is called heading, not title, because title would clash with the native tooltip attribute.

6) PageHeader — <header>
  title: ReactNode   (renders as h1, --text-xl/700)
  sub?: ReactNode   (small line, 13px --ink-3, e.g. "12월 14일 월요일")
  subPlacement?: "above" | "inline" | "below"   (default "above")
  actions?: ReactNode   (right-side button group, wraps on narrow screens)
  children?: ReactNode   (same row, right after the h1, e.g. the ‹ 2026년 12월 › month switcher)
  className?: string; + HTML props
  There is no handwritten subtitle slot.

7) Amount — <span>
  value: number   (stored sign is ignored when type is given)
  type?: "in" | "out"
  signed?: boolean   (default: true when type is given, false otherwise)
  size?: "xs" | "sm" | "base" | "md" | "lg" | "xl" | "2xl" | "hero"   (matches the §3.2 token names; leave it out to inherit the parent's font size)
  className?: string; + span props (no children)
  Output: out → "−₩4,900" (U+2212); in → "+₩120,000" in --income colour. With no type, a negative value always gets "−" and a positive value gets "+" only when signed. Zero is always "₩0" with no sign.
  Weight is 600; lg and larger are 700. xl, 2xl and hero apply the matching tracking/leading tokens. Spending and neutral amounts inherit the parent's text colour.
  For strings: formatAmount(value: number, opts?: { type?: "in" | "out"; signed?: boolean }): string follows the same rules (use it for aria-label, title and similar). MINUS_SIGN = "−".

8) Badge — <span>, 12/600, --radius-sm
  tone?: "neutral" | "highlight" | "income" | "alert" | "soon"   (default "neutral"; soon = 준비중)
  neutral = --sunken background, --ink text ("결제"). highlight = --highlight with --on-highlight ("D-11"). income = --income with --on-ink ("입금"). alert = --alert with --on-ink.
  children?: ReactNode; className?: string; + span props

9) Field — label + 44px input box + hint/error text
  label: ReactNode   (required)
  hideLabel?: boolean   (visually hidden, still read by screen readers; for search boxes)
  hint?: ReactNode; error?: ReactNode   (when error is set: --alert border, aria-invalid, and the error replaces the hint)
  leading?: ReactNode; trailing?: ReactNode   (inside the box, left/right: icon, "원" unit, ⌘K hint, etc.)
  children: ReactElement   (exactly one input / select / textarea; more than one is a type error)
  className?: string   (outer wrapper); + div props
  Field fills in id (keeps the child's id if it has one), aria-describedby (merged with any existing value) and aria-invalid on the child. Do not style the child's border or background yourself: the box draws the border, background and focus ring. A textarea gets a minimum height of 88px.
  Example: <Field label="금액" error={err}><input inputMode="numeric" value={v} onChange={e => setV(e.target.value)} /></Field>

10) EmptyState — centred
  title: ReactNode   (rendered as <p>, 15/600; does not affect the heading outline)
  description?: ReactNode   (13px --ink-2)
  action?: ReactNode   (e.g. a Button)
  compact?: boolean   (smaller padding for small cards)
  className?: string; + div props (no children)

### 8.3 공용 화면 요소

- 페이지 제목은 `PageHeader`, 필터는 `Segmented`, 금액은 `Amount`를 쓴다.
- 캘린더의 월간 그리드는 `src/screens/calendar/MonthCard.module.css`에 둔다. 오늘은 강조색 배지, 선택일은 테두리로 구분한다. 정확한 시간은 선택한 날짜의 목록에 표시한다.
- 홈과 캘린더는 `CalendarEventRow`를 공유한다. 일정 수정 버튼은 마우스를 올리지 않아도 보이고, 일정 제목과 장소가 길면 줄바꿈한다.
- 모달 닫기는 `ModalCloseButton`, 삭제는 `Button`의 danger 변형을 사용한다.
- Search: SearchEntry ids are now home/txns/subs/calendar/memo/salary/loan/crop/pdf/settings. Transaction results use id "txns" (was "ledger"); the SearchEntry type itself is unchanged.
- DemoBanner: uses `<Button variant="primary" size="sm">`. The `.banner .cta` rule in DemoBanner.module.css keeps it dark (--on-highlight background, --highlight text) in both light and dark mode, and 44px on touch screens.
- The modal and the search overlay use --shadow-lift, following styles.css and the token stage.

### 8.4 PC 셸 (Shell · Icon · nav)

[Topbar] import { Topbar, type TopbarProps } from "@/components/Shell";
props: { today: Date; headline?: string; onQuickEntry?: (text: string) => void; onSearch?: () => void; dark?: boolean; onToggleDark?: () => void; timerSlot?: React.ReactNode; widgetSlot?: React.ReactNode }
- headline 이 없거나 "" 이면 "오늘도 차근차근 적어봐요" 를 씁니다. 날짜("12월 14일 월요일")는 Topbar 가 직접 그립니다(<time>, h1 위).
- 빠른 기록 입력칸은 onQuickEntry 를 줄 때만 보입니다(숨은 라벨 "빠른 기록", 폭 260~340px, Field 사용). Enter 를 누르면 trim 한 내용으로 onQuickEntry(text) 를 호출하고 칸을 비웁니다. 빈 문자열과 한글 조합 중의 Enter 는 무시합니다.
- 검색 버튼("검색 ⌘K", aria-keyshortcuts 지정)은 onSearch 를 줄 때만 보입니다. 테마 버튼(aria-label "다크 모드로 바꾸기"/"라이트 모드로 바꾸기")은 onToggleDark 를 줄 때만 보입니다. 순서는 빠른 기록 → 검색 → timerSlot → widgetSlot → 테마입니다.
- 루트는 <header>, 제목은 h1(--text-xl/700) 입니다. 아래 여백은 --space-5 입니다.

[Icon] import { Icon } from "@/components/Icon"; props { name: string; size?: number (기본 18); className?: string }. 24 격자, 선 굵기 1.6, currentColor, 항상 aria-hidden.
전체 이름: home, wallet, repeat, crop, pdf, coin, cash, note, settings, bell, moon, sun, plus, check, x, play, pause, reset, arrow, arrowUp, arrowDown, search, trash, cal, sparkle, zap, coffee, target, flame, copy, folder, star, starFilled, pin, pinFilled, tag, bold, italic, list, image, link, more, history, quote, h1, logout, close, arrowRight, chevronLeft, chevronRight, chevronDown, chevronUp, filter, download, upload, receipt, board, timer, user, edit, calculator, alert, info, minus, rotateLeft, rotateRight, flipHorizontal, clock, mail, lock, key, shield, eye, eyeOff
(close 는 x 와 모양이 같습니다. more 는 가로 점 3개입니다.)

[Sidebar] <Sidebar active={NavKey | null} />. 예전 onSelect prop 은 없앴고, 항목이 next/link 로 직접 이동합니다.
active 키(NavKey, src/lib/nav.ts 의 NAV_KEYS): "home" | "txns" | "subs" | "calendar" | "memo" | "salary" | "loan" | "crop" | "pdf" | "settings". "settings" 이면 하단 환경설정 버튼이 눌린 모양이 됩니다.
pathToNavKey(pathname) 대응: /dashboard → home, /dashboard/ledger → txns, /dashboard/cash → loan, /tools/crop·/tools/pdf → crop·pdf, 그 밖의 경로는 null.

[기타 export] Shell.tsx 의 AppFrame({ sidebar?, top?, children }) 는 2단 틀이고(sidebar 가 없으면 한 칸) top 은 본문 칸 맨 위 띠(데모 배너) 자리입니다. LoadingScreen 은 전체 화면 로고 + 뼈대, PageSkeleton 은 본문 자리 뼈대입니다. 두 화면 모두 role=status, 0.15초 늦게 나타나며 prefers-reduced-motion 을 따릅니다. 타입 AppFrameProps, SidebarProps, TopbarProps.
nav.ts 의 export 는 NAV_KEYS, type NavKey, navKeyToHref(key)(기존과 동일), pathToNavKey(pathname) 입니다.

### 8.5 공용 연결부 (이미 구현됨 — 그대로 쓴다)

- **빠른 기록 전달**: `useModalStore().openTxn(undefined, text)` 를 부르면 거래 모달이 빠른 기록 모드로 열리고 입력칸에 `text` 가 들어간 채 시작한다. (`src/store/modal.ts`, `ModalState.quickText`, `TxnModal` 의 `initialQuickText` → `useQuickEntry` 의 `initialText`)
- **검색 열기**: `useSearchStore((s) => s.setOpen)(true)` (`src/store/search.ts`). dashboard layout 과 `HomeClient` 는 이미 이 store 를 쓴다.
- **금액 포맷**: `formatWon` / `formatAmount` 은 `ko-KR` 로 고정됐다. 금액 표시는 공용 `Amount` 를 우선 쓴다.

### 8.6 처음 점검에서 확인한 기능 결함 (모두 고침)

- **정기구독 수정·삭제·상태 변경이 저장되지 않았다.** 저장·삭제 버튼이 `onClose` 만 불렀다. 지금은 `useSubscriptions()` 의 `upsert` / `remove` 로 끝난다.
- **모바일 스티커 메모는 조회만 됐다.** 지금은 스티커 시트로 추가·수정·삭제한다.
- **모바일 메뉴의 이미지 도구 항목이 이동하지 않았다.** 지금은 `/tools/*` 링크다.
- 정의되지 않은 CSS 변수 사용: `--shadow-lg`(MemoPage.module.css), `--mint`(mobile/screens/Notifications.tsx), `--serif`(mobile/screens/Theme.tsx) → §3 토큰으로 바꾼다.

### 8.7 검증 명령

`pnpm verify`(typecheck + lint + test + build). 한 파일만 돌리는 방법은 [테스트](wiki/testing.md#한-파일한-테스트만-돌리기).

## 8.9 입력 모달 (일정 · 거래)

- 모드는 둘뿐이다: **한 줄 입력**(자연어 해석) 과 **폼 하나**(추가·수정 공용). 단계별 마법사는 두지 않는다.
- 한 줄 입력의 "자세히 입력"은 해석한 내용을 폼에 채워서 넘긴다. 폼의 "한 줄로 적기"로 되돌아가면 적던 문장이 남아 있다.
- 폼에는 네이티브 `<select>` 대신 `Segmented` · `Chip` 을 쓴다. 선택 항목(장소·메모)은 "＋ … 적기"로 접어 둔다.
- 일정 색은 분류를 따라간다(범례와 같게). 거래의 결제 수단, 일정 알림처럼 저장·동작하지 않는 입력은 두지 않는다.
- 폼 뼈대 스타일은 `src/components/ModalForm.module.css` 를 같이 쓴다.

## 9. 진행 상황

### 2026-12-29 두 번째 리디자인

모든 화면을 새 시안에 맞추고 계산·훅·그리기로 나눴다. 바뀐 모양은 §4·§5 에 있다. 기능·데이터·DB 는 바꾸지 않았다.

아래는 2026-12-15 에 적은 기록이다. 그 뒤 바뀐 것은 §5 가 맞다.

1차분(홈·거래·메모 목록·모바일 탭, 토큰·공용 컴포넌트)은 `main` 에 올라가 운영 배포됐다(`de5e76e`). 그 뒤 "실제 사용자가 막히지 않게" 정리한 2차분은 아래와 같다. typecheck · lint · build 통과, 데모 데이터로 PC 6개 화면과 모바일 3개 화면을 눈으로 확인했다. 실제 Supabase 로그인 상태에서의 확인은 하지 않았다.

### 끝난 것

| 영역 | 내용 |
|---|---|
| 기반 | 토큰·다크 토큰, Pretendard, 공용 컴포넌트 10종(`src/components/ui`), PC 셸, `Modal` 에 role="dialog" |
| 홈 | 남은 예산 · 다가오는 일 · 최근 거래 · 오늘 할 일 · 스티커 · 집중 타이머. 환경설정의 월급일 반영, 반복 일정 표시, 할 일 개수 제한 제거 |
| 거래 | 가계부+거래내역 통합(`/dashboard/ledger` 리다이렉트), 합계 띠, 필터, 페이징, `내역 \| 분석` 탭. 동작하지 않던 영수증 첨부 제거 |
| 메모 | `MemoEditor` 분리, 목록 보기. 새 메모가 바로 열림, 메모 링크(`?id=`)로 열기, 비어 있던 휴지통 폴더 숨김 |
| 정기구독 | `SubsPage` + `SubFormModal` 로 다시 작성. 추가·수정·삭제·일시정지가 저장됨. 결제일이 없는 달 처리, 연 결제 월·일. 가짜 사용량 기반 "절약 분석" 제거 |
| 캘린더 | `PageHeader`, 달 이동, "오늘", 날짜 칸 버튼, 반복 일정 펼쳐 그리기. `EventModal` 의 배지·동작 안 하던 알림 선택 제거 |
| 설정 | 아바타 정렬, 실제 플랜 표시, 저장 안 되는 항목은 "준비중" 비활성, 비밀번호·계정 삭제 폼 정돈 |
| 계산기·도구 | 연봉(연봉↔월급 전환 시 금액 환산, 요율 기준 연도 표기), 대출(거치기간 상한, 마지막 회차 잔액 정리), 이미지 자르기(프리셋 크기대로 내보내기), PDF(추가 시 순서 유지) |
| 인증 | 비밀번호 재설정 끝까지 동작(`/reset-password`), 가입 확인 메일 화면, 오류 문구 한국어, `next` 내부 경로만 허용, 온보딩 화면 제거 |
| 랜딩 | 가짜 사용자 수·통계·후기, 없는 기능 문구, 죽은 링크 제거. CTA 는 `/signup`·`/login` 링크 |
| 모바일 | 탭 `홈/거래/＋/캘린더/메모`. 모든 시트가 `Sheet`·`useSheetAction` 공용 틀로 저장·삭제. 빠른 기록(한 줄 입력 → 해석 결과 → 저장), 거래 수정·삭제, 일정·구독·스티커·프로필 저장. 가짜 검색 결과·가짜 수입 제거 |
| 데이터 | 새 항목은 id 없이 저장, 급여 추정에 "월급" 분류 포함, `profiles.plan` 보호 마이그레이션(0013) |

### 남은 것

- 메모 보드 보기(§5.4) — 만들지 않았다. 목록 보기만 있다.
- **알림** — 푸시·이메일·일정 알림 모두 없다. 설정에는 "준비중" 으로만 보인다.
- **이용약관·개인정보처리방침은 초안이다.** `/terms`·`/privacy` 의 운영자 정보와 시행일을 `src/lib/legal.ts` 에 채우고 내용을 확인한 뒤 배포한다.
- Supabase 대시보드 설정(Site URL · Redirect URLs · SMTP · 메일 템플릿)과 마이그레이션 0013 적용 — README "운영 전 Supabase 설정".
- ~~Pro 로 잠긴 기능이 아직 없다.~~ 이후 스티커·반복 거래·자동 분류·저축 목표 한도와 Pro 전용 표시가 생겼다. 현재 목록은 `docs/wiki/architecture.md` "플랜으로 막힌 기능".
- 연봉 계산기 요율은 2027년 기준이다. 국민연금 상한은 2027년 7월에 다시 갱신해야 한다.
- ~~랜딩 전용 전역 CSS.~~ 지우고 구역마다 CSS 모듈로 옮겼다.
- `db.types.ts` 재생성(0009·0011·0012 반영).
- 실제 로그인 상태 점검: `docs/supabase-e2e-checklist.md`.
