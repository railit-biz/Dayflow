import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { homeLayout } from "@/lib/home-widgets";
import { computeHomeBudget, type HomeBudget } from "@/lib/home-budget";
import { BudgetHero, budgetHeadline } from "@/screens/home/BudgetHero";
import { ChecklistView } from "@/screens/home/Checklist";
import { DailyLogView } from "@/screens/home/DailyLogCard";
import { panelShift } from "@/screens/home/FocusTimer";
import { toDomain as taskToDomain } from "@/data/source/mappers/checklist";
import { MiniCalendar } from "@/screens/home/MiniCalendar";
import { miniMonth } from "@/screens/home/miniMonth";
import { PinnedInfoView, UndoLine } from "@/screens/home/PinnedInfoCard";
import { recentRows } from "@/screens/home/recentRows";
import { RecentTxns } from "@/screens/home/RecentTxns";
import { DeskBoardView } from "@/screens/home/StickyNotes";
import { GeneralTimer } from "@/screens/home/timers/GeneralTimer";
import { Pomodoro } from "@/screens/home/timers/Pomodoro";
import { StopwatchView } from "@/screens/home/timers/Stopwatch";
import { Upcoming } from "@/screens/home/Upcoming";
import { upcomingItems } from "@/screens/home/upcomingItems";
import { WidgetEditModal, WidgetEditor, WidgetProModal } from "@/screens/home/WidgetEditor";
import type { CalendarEvent, StickyNote, Subscription, Txn } from "@/types";

const noop = () => {};
const save = async () => {};
const today = new Date(2026, 11, 23);
const todayKey = "2026-12-23";

const txn = (id: number, date: string, extra: Partial<Txn> = {}): Txn =>
  ({ id, date, label: `가게${id}`, type: "out", amount: -1000, cat: "식비", ...extra });
const event = (id: number, date: string, extra: Partial<CalendarEvent> = {}): CalendarEvent =>
  ({ id, date, title: `일정${id}`, cat: "업무", color: "", allDay: false, startTime: "14:00", ...extra } as CalendarEvent);
const sub = (id: number, day: number, extra: Partial<Subscription> = {}): Subscription =>
  ({ id, name: `구독${id}`, price: 3300, day, cycle: "월", status: "active", cat: "음악", ...extra });

// ---- 예산 ----
const budget = (spent: number, salary = 100_000): HomeBudget => computeHomeBudget([
  ...(salary ? [txn(1, "2026-12-01", { label: "급여", type: "in", amount: salary, cat: "급여" })] : []),
  ...(spent ? [txn(2, "2026-12-02", { amount: -spent })] : []),
], [], today, 10);
const hero = (b: HomeBudget) => render(h(BudgetHero, { budget: b, monthPct: 74, onAdd: noop }));

test("예산 카드는 남은 돈, 하루 예산, 사용률을 보여 준다", () => {
  const view = hero(budget(44_000));
  assert.equal(view.get("region").name, "12월 예산");
  assert.match(view.text, /월급일까지 D-18/);
  assert.match(view.text, /남은 예산 ₩56,000/);
  assert.match(view.text, /오늘의 예산 ₩3,111/);
  assert.equal(view.get("img").name, "예산 100,000원 중 44% 사용, 이번 달은 74% 지났어요");
});

test("예산을 다 쓰거나 넘으면 하루 예산 대신 그 사실을 알린다", () => {
  assert.match(hero(budget(100_000)).text, /예산을 다 썼어요/);
  const over = hero(budget(112_000)).text;
  assert.match(over, /예산을 ₩12,000 넘었어요/);
  assert.doesNotMatch(over, /오늘의 예산/);
  assert.deepEqual([44_000, 85_000, 100_000, 112_000].map((spent) => budgetHeadline(budget(spent))), [
    "이번 달은 예산 안쪽이에요", "예산이 얼마 안 남았어요", "이번 달 예산을 다 썼어요", "이번 달 예산을 넘었어요",
  ]);
});

test("급여나 기록이 없으면 막대 없이 기록할 곳을 알려 준다", () => {
  const noIncome = hero(budget(5000, 0));
  assert.equal(noIncome.all("img").length, 0);
  assert.equal(noIncome.all("button", "급여 기록하기").length, 1);
  assert.equal(hero(budget(0, 0)).all("button", "기록하기").length, 1);
});

// ---- 다가오는 일 ----
const source = { events: [], subs: [], nextPayday: null, payAmount: 0, today };

test("다가오는 일은 14일 안에서 날짜순 6줄이고 같은 날은 입금, 결제, 일정 차례다", () => {
  const items = upcomingItems({
    ...source,
    events: [event(1, "2026-12-24", { startTime: "19:00" }), event(2, "2026-12-24", { startTime: "09:00" }), event(3, "2027-01-06")],
    subs: [sub(1, 24), sub(2, 5), sub(3, 24, { status: "paused" }), sub(4, 6)],
    nextPayday: new Date(2026, 11, 24),
    payAmount: 100,
  });
  assert.deepEqual(items.map((item) => item.key), ["payday", "s-1", "e-2-2026-12-24", "e-1-2026-12-24", "s-2"]);
  assert.deepEqual(items.map((item) => item.dayLabel).slice(3), ["내일", "1.5 화"]);
  assert.deepEqual(items.map((item) => item.firstOfDay), [true, false, false, false, true]);
  assert.equal(upcomingItems({ ...source, events: Array.from({ length: 9 }, (_, i) => event(i, todayKey)) }).length, 6);
  // 종일 일정은 예전에 적은 시각이 남아 있어도 그날의 맨 앞에 둔다.
  const sameDay = upcomingItems({ ...source, events: [event(1, todayKey, { startTime: "09:00" }), event(2, todayKey, { allDay: true, startTime: "18:00" })] });
  assert.deepEqual(sameDay.map((item) => item.key), [`e-2-${todayKey}`, `e-1-${todayKey}`]);
});

test("다가오는 일의 일정만 누를 수 있고 날짜와 시각을 함께 읽는다", () => {
  const items = upcomingItems({ ...source, events: [event(1, "2026-12-24")], subs: [sub(1, 25)] });
  const view = render(h(Upcoming, { items, today: todayKey, reserved: 3300, onEditEvent: noop }));
  const edit = view.get("button");
  assert.equal(edit.name, "일정1 일정 수정");
  assert.equal(view.description(edit), "내일 14:00");
  assert.equal(view.all("listitem").length, 2);
  assert.match(view.text, /예정 구독료 ₩3,300/);
  assert.equal(view.get("link", "캘린더").attrs.href, "/dashboard/calendar");
});

test("예정된 일이 없으면 일정 추가를 권하고 구독료 줄은 0원이면 숨긴다", () => {
  const view = render(h(Upcoming, { items: [], today: todayKey, reserved: 0, onEditEvent: noop }));
  assert.equal(view.all("button", "일정 추가").length, 1);
  assert.doesNotMatch(view.text, /예정 구독료/);
});

// ---- 최근 거래 ----
test("최근 거래는 오늘만 말로 적고 수정 버튼을 메모까지 불러 구분한다", () => {
  const rows = recentRows([txn(1, todayKey, { label: "샐러디", note: "점심" }), txn(2, "2026-12-22"), txn(3, "2026-12-22")], todayKey);
  assert.deepEqual(rows.map((row) => [row.day, row.firstOfDay]), [["오늘 12.23", true], ["12.22 화", true], ["12.22 화", false]]);
  const view = render(h(RecentTxns, { rows, onEditTxn: noop, onAdd: noop }));
  assert.equal(view.get("table").name, "최근 거래");
  assert.deepEqual(view.all("columnheader").map((head) => head.name), ["날짜", "내역", "분류", "금액", "수정"]);
  assert.deepEqual(view.all("button").map((button) => button.name), ["샐러디 점심 수정", "가게2 수정", "가게3 수정"]);
});

test("거래가 없으면 표 대신 기록하기를 보여 준다", () => {
  const view = render(h(RecentTxns, { rows: [], onEditTxn: noop, onAdd: noop }));
  assert.equal(view.all("table").length, 0);
  assert.equal(view.all("button", "기록하기").length, 1);
});

// ---- 할 일 ----
const task = (id: number, done = false) => ({ id, text: `할 일${id}`, done, time: "12:30" });
const checklist = (props: Partial<ComponentProps<typeof ChecklistView>> = {}) => render(h(ChecklistView, {
  pending: [task(1), task(2)], completed: [task(3, true)], input: "", saving: false, error: "", announcement: "",
  completedOpen: false, onInput: noop, onAdd: noop, onToggle: noop, onRemove: noop, onToggleCompleted: noop, ...props,
}));

test("완료한 일은 접혀 있고 펼치면 체크된 채로 나온다", () => {
  const folded = checklist();
  assert.match(folded.text, /2개 남음/);
  assert.equal(folded.all("checkbox").length, 2);
  assert.equal(folded.get("button", "완료 1개").attrs["aria-expanded"], "false");

  const open = checklist({ completedOpen: true });
  assert.equal(open.get("button", "완료 1개").attrs["aria-expanded"], "true");
  assert.deepEqual(open.all("checkbox").map((box) => "checked" in box.attrs), [false, false, true]);
  assert.equal(open.all("button", /삭제$/).length, 3);
});

test("할 일의 빈 화면, 모두 끝냄, 저장 중, 실패를 구분한다", () => {
  const empty = checklist({ pending: [], completed: [] });
  assert.match(empty.text, /오늘 할 일이 비어 있어요/);
  assert.equal(empty.all("button", /^완료/).length, 0);
  assert.match(checklist({ pending: [] }).text, /모두 끝냈어요/);
  // 포커스를 잃지 않게 저장 중에도 disabled 로 막지 않는다.
  const box = checklist({ saving: true }).all("checkbox")[0];
  assert.equal(box.attrs["aria-disabled"], "true");
  assert.equal("disabled" in box.attrs, false);
  assert.equal(checklist({ error: "저장하지 못했어요" }).get("alert").text, "저장하지 못했어요");
});

test("할 일의 시각은 24시간으로 적고 없거나 잘못된 값은 비운다", () => {
  const row = (due_at: string | null) => taskToDomain({ id: "1", content: "장보기", done: false, due_at } as Parameters<typeof taskToDomain>[0]).time;
  assert.equal(row("2026-12-23T14:05:00"), "14:05");
  assert.equal(row("2026-12-23T00:30:00"), "00:30");
  assert.equal(row(null), undefined);
  assert.equal(row("모름"), undefined);
  assert.match(checklist().get("checkbox", /할 일1/).name, /12:30/);
  assert.doesNotMatch(checklist({ pending: [{ id: 1, text: "장보기", done: false }] }).get("checkbox").name, /\d/);
});

// ---- 미니 캘린더 ----
const calendar = (events: CalendarEvent[], initialDate?: string) => render(h(MiniCalendar, {
  month: miniMonth(events, today), onOpen: noop, onEditEvent: noop, initialDate,
}));

test("미니 캘린더는 이번 달 날짜만 누를 수 있고 오늘과 일정이 있는 날을 이름에 적는다", () => {
  const view = calendar([event(1, "2026-12-24"), event(2, "2027-01-03"), event(3, "2027-01-04")]);
  assert.equal(view.get("region").name, "2026년 12월");
  assert.equal(view.all("button", /^12월 \d+일/).length, 31);
  assert.equal(view.get("button", "12월 23일, 오늘").attrs["aria-pressed"], "false");
  assert.equal(view.all("button", "12월 24일, 일정 있음").length, 1);
  assert.match(view.text, /일정 1개/);
  assert.deepEqual(view.all("button", /일정 수정$/).map((button) => button.name), ["일정1 일정 수정", "일정2 일정 수정"]);
});

test("날짜를 고르면 그날 일정과 일정 추가를 보여 준다", () => {
  const view = calendar([event(1, "2026-12-24")], "2026-12-25");
  assert.equal(view.get("button", "12월 25일").attrs["aria-pressed"], "true");
  assert.match(view.text, /12월 25일 일정 0개/);
  assert.match(view.text, /등록된 일정이 없어요/);
  assert.equal(view.all("button", "날짜 선택 해제").length, 1);
});

test("미니 캘린더의 가까운 일정은 다가오는 일과 같은 날짜로 적고, 없으면 아래 칸을 그리지 않는다", () => {
  assert.match(calendar([event(1, "2026-12-24"), event(2, "2027-01-03")]).text, /내일 · .*1\.3 일 · /);
  const none = calendar([]);
  assert.match(none.text, /일정 0개/);
  assert.doesNotMatch(none.text, /일정이 없어요/);
});

// ---- 내 보드 ----
const note = (id: number): StickyNote => ({ id, color: "yellow", title: `메모${id}`, text: "글", date: "2026-12-23T08:52:00", author: "나" });
const board = (count: number, props: Partial<ComponentProps<typeof DeskBoardView>> = {}) => render(h(DeskBoardView, {
  notes: Array.from({ length: count }, (_, i) => note(i + 1)),
  quota: { limit: 3, canAdd: count < 3, message: count < 3 ? "" : "스티커는 최대 3장까지 붙일 수 있어요." },
  color: "pink", setColor: noop, creating: false, addFailed: false, add: save, patch: save, remove: save, ...props,
}));

test("보드는 한도에서 추가만 막고 고른 색과 떼기·크기 조절 버튼을 보여 준다", () => {
  const full = board(3);
  assert.match(full.text, /스티커 3 \/ 3/);
  assert.equal("disabled" in full.get("button", "스티커").attrs, true);
  assert.equal(full.get("button", "분홍").attrs["aria-pressed"], "true");
  assert.equal(full.all("button", /스티커 떼기$/).length, 3);
  assert.equal(full.all("button", /크기 조절$/).length, 3);
  assert.match(full.text, /나 · 12월 23일 08:52/);
  assert.equal(full.all("status").length, 0);
});

test("스티커가 없거나 한도를 넘었거나 추가에 실패한 보드를 구분한다", () => {
  assert.equal(board(0).all("button", "스티커 메모 붙이기").length, 1);
  assert.match(board(4).get("status").text, /최대 3장/);
  const failed = board(1, { addFailed: true });
  assert.equal(failed.all("alert").length, 1);
  assert.equal(failed.all("button", "다시 저장").length, 1);
});

test("오늘의 한 줄은 보드와 모바일에서 같은 이름으로 읽히고 제목 단계만 다르다", () => {
  for (const [onBoard, tag] of [[true, "h3"], [false, "h2"]] as const) {
    const view = render(h(DailyLogView, {
      onBoard, today, mood: "fire", line: "잘 끝났다", failed: true, onMood: noop, onLine: noop, onCommit: noop, onRetry: noop,
    }));
    assert.equal(view.get("region", "오늘의 한 줄").tag, "section");
    assert.equal(view.get("heading", "오늘의 한 줄").tag, tag);
    assert.deepEqual(view.all("button").map((b) => b.name), ["차분", "좋음", "피곤", "집중", "혼란", "복잡", "다시 저장"]);
    assert.equal(view.get("button", "집중").attrs["aria-pressed"], "true");
    assert.equal(view.description(view.field("오늘의 한 줄")), "5 / 80");
  }
});

test("자주 쓰는 정보는 줄마다 고치기·복사·삭제를 두고 비면 안내한다", () => {
  const view = render(h(PinnedInfoView, { pins: [{ id: 1, label: "wifi", value: "1234" }], upsert: save, remove: save }));
  assert.deepEqual(view.all("button").map((b) => b.name), ["추가", "wifi / 1234", '"wifi / 1234" 복사', '"wifi / 1234" 삭제']);
  assert.match(render(h(PinnedInfoView, { pins: [], upsert: save, remove: save })).text, /꽂아 둔 정보가 없어요/);
});

test("지운 정보는 무엇을 지웠는지 알리고 되돌리기를 준다", () => {
  const line = (props: Partial<Parameters<typeof UndoLine>[0]>) =>
    render(h(UndoLine, { pin: null, size: "md", saving: false, error: "", onUndo: noop, ...props })).get("status");
  const pin = { id: 1, label: "wifi", value: "1234" };
  assert.equal(line({}).text, "");
  assert.match(line({ pin }).text, /"wifi \/ 1234" 지웠어요.*되돌리기/);
  assert.match(line({ pin, error: "되돌리지 못했어요" }).text, /되돌리지 못했어요.*되돌리기/);
});

// ---- 위젯 편집 ----
test("위젯 편집 버튼은 무료일 때만 Pro 기능이라고 알린다", () => {
  const props = { layout: homeLayout(false), onSave: noop, canShow: () => true, calendarOff: false, offer: "" };
  assert.equal(render(h(WidgetEditor, { ...props, pro: false })).get("button").name, "홈 위젯 편집, Pro 기능");
  assert.equal(render(h(WidgetEditor, { ...props, pro: true })).get("button").name, "홈 위젯 편집");
});

test("위젯은 칸의 끝에서 더 옮길 수 없고 하나도 없으면 저장을 막는다", () => {
  const modal = (hidden: string[], calendarOff = false) => render(h(WidgetEditModal, {
    layout: { ...homeLayout(false), hidden } as ReturnType<typeof homeLayout>,
    onSave: noop, onClose: noop, calendarOff, canShow: (id) => !calendarOff || id !== "calendar",
  }));
  const view = modal(["tasks"]);
  assert.equal(view.get("dialog").name, "홈 위젯 편집");
  assert.equal("disabled" in view.get("button", "예산 위로").attrs, true);
  assert.equal("disabled" in view.get("button", "예산 아래로").attrs, false);
  assert.equal("disabled" in view.get("button", "다가오는 일 위로").attrs, true);
  assert.equal("disabled" in view.get("button", "미니 캘린더 아래로").attrs, true);
  assert.equal(view.all("button").some((button) => button.name === "오늘 할 일 숨기기"), false);
  view.get("button", "오늘 할 일 다시 보이기");
  view.get("button", "왼쪽·오른쪽 바꾸기");
  assert.equal(view.all("alert").length, 0);

  const none = modal(["budget", "upcoming", "board", "tasks", "recent"], true);
  assert.match(none.get("alert").text, /하나 이상 선택해 주세요/);
  assert.equal("disabled" in none.get("button", "배치 저장").attrs, true);
  assert.equal(none.get("link", "화면 설정").attrs.href, "/dashboard/settings?tab=appearance");
});

test("무료 안내는 받은 가격 문구를 그대로 쓰고 구독 화면으로 보낸다", () => {
  const view = render(h(WidgetProModal, { offer: "월 ₩3,900", onClose: noop }));
  assert.match(view.text, /Pro에서는 홈 위젯의 순서를 바꾸거나 숨길 수 있어요/);
  assert.match(view.text, /월 ₩3,900/);
  assert.doesNotMatch(view.text, /무료 체험/);
  assert.equal(view.get("link", "Pro로 업그레이드").attrs.href, "/dashboard/settings?tab=account");
});

// ---- 타이머 ----
const countdown = { remaining: 1104, total: 1500, running: true, finished: false, toggle: noop, reset: noop, acknowledge: noop };

test("타이머 세 가지는 도는지에 따라 버튼 글이 바뀐다", () => {
  const pomodoro = render(h(Pomodoro, { timer: { ...countdown, mode: "focus", sessions: 1, switchMode: noop } }));
  assert.match(pomodoro.text, /18:24/);
  assert.match(pomodoro.text, /1회 완료 · 오늘 25분 집중했어요/);
  assert.equal(pomodoro.all("button", "일시정지").length, 1);

  const general = render(h(GeneralTimer, { timer: { ...countdown, remaining: 300, total: 300, running: false } }));
  assert.equal(general.get("button", "5분").attrs["aria-pressed"], "true");
  assert.equal(general.all("button", "시작").length, 1);

  const watch = (running: boolean, laps: number[]) => render(h(StopwatchView, {
    timer: { elapsed: 134_380, running, laps, toggle: noop, lap: noop, reset: noop },
  }));
  assert.match(watch(true, [1000]).text, /02:14\.38/);
  assert.equal(watch(true, [1000]).all("region", "랩 기록").length, 1);
  assert.equal("disabled" in watch(false, []).get("button", "기록").attrs, true);
});

test("타이머 팝오버는 본문 왼쪽 끝을 넘을 때만 넘은 만큼 민다", () => {
  assert.equal(panelShift(1200, 340, 264), 0);
  assert.equal(panelShift(543, 340, 248), 45);
});
