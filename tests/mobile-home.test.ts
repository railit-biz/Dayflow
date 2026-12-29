import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { computeHomeBudget } from "@/lib/home-budget";
import { budgetHeadline } from "@/screens/mobile/shared/budget";
import { BudgetCard } from "@/screens/mobile/tabs/home/BudgetCard";
import { RecentCard } from "@/screens/mobile/tabs/home/RecentCard";
import { StickyLine } from "@/screens/mobile/tabs/home/StickyLine";
import { TasksCard } from "@/screens/mobile/tabs/home/TasksCard";
import { UpcomingCard } from "@/screens/mobile/tabs/home/UpcomingCard";
import { stickyPreview, upcomingItems } from "@/screens/mobile/tabs/home/upcomingItems";
import type { CalendarEvent, StickyNote, Subscription, Txn } from "@/types";

const noop = () => {};
const today = new Date(2026, 11, 23);
const TODAY = "2026-12-23";

const event = (patch: Partial<CalendarEvent>): CalendarEvent => ({ id: "e", title: "회의", date: TODAY, ...patch });
const sub = (patch: Partial<Subscription>): Subscription =>
  ({ id: 1, name: "구독", cat: "기타", price: 1000, cycle: "월", day: 23, status: "active", ...patch });
const txn = (patch: Partial<Txn>): Txn =>
  ({ id: 1, date: TODAY, label: "점심", cat: "식비", amount: 9500, type: "out", ...patch }) as Txn;

test("다가오는 일은 2주 안의 일정과 결제를 날짜와 시각순으로 네 개까지 고른다", () => {
  const items = upcomingItems(
    [
      event({ id: "late", title: "회식", date: "2026-12-24", startTime: "19:00" }),
      event({ id: "early", title: "리뷰", date: "2026-12-24", startTime: "14:00" }),
      event({ id: "all", title: "휴가", date: "2027-01-05", allDay: true, startTime: "09:00" }),
      event({ id: "far", title: "먼 일정", date: "2027-01-06" }),
    ],
    [sub({ name: "음악", day: 24 }), sub({ id: 2, name: "멈춤", status: "paused" }), sub({ id: 3, name: "먼 결제", day: 6 })],
    today,
  );
  assert.deepEqual(items.map((item) => [item.date, item.title, item.kind === "event" ? item.time : item.amount]), [
    ["2026-12-24", "음악", 1000],
    ["2026-12-24", "리뷰", "14:00"],
    ["2026-12-24", "회식", "19:00"],
    ["2027-01-05", "휴가", "종일"],
  ]);
  const many = Array.from({ length: 6 }, (_, i) => event({ id: String(i) }));
  assert.equal(upcomingItems(many, [], today).length, 4);
});

test("다가오는 일은 배지로 종류를 나누고 비면 안내한다", () => {
  const view = (items: ComponentProps<typeof UpcomingCard>["items"]) => render(h(UpcomingCard, {
    items, today: TODAY, onOpenCalendar: noop, onOpenEvent: noop, onOpenSub: noop,
  }));
  const filled = view(upcomingItems([event({ title: "리뷰", date: "2026-12-25", startTime: "14:00" })], [sub({ name: "음악" })], today));
  filled.get("region", "다가오는 일");
  assert.match(filled.get("button", /음악/).text, /오늘.*결제.*₩1,000/);
  assert.match(filled.get("button", /리뷰/).text, /25일 금.*일정.*14:00/);
  assert.match(view([]).text, /앞으로 2주 동안 예정된 일이 없어요/);
});

test("예산 카드는 기록·급여·초과에 맞춰 안내를 바꾼다", () => {
  const pay = txn({ id: 9, date: "2026-12-10", label: "월급", cat: "급여", amount: 1_000_000, type: "in" });
  const view = (rows: Txn[], subs: Subscription[] = []) => render(h(BudgetCard, {
    budget: computeHomeBudget(rows, subs, today), monthPct: 74, onAddTxn: noop,
  }));

  const normal = view([pay, txn({ amount: 440_000 })], [sub({ day: 25, price: 20_000 })]);
  normal.get("region", "남은 예산");
  normal.get("img", "예산의 44% 사용, 이번 달은 74% 지났어요");
  assert.match(normal.text, /월급일까지 D-18/);
  assert.match(normal.text, /₩560,000/);
  assert.match(normal.text, /쓴 돈 ₩440,000 · 44%/);
  assert.match(normal.text, /오늘의 예산 ₩30,000/);
  assert.match(normal.text, /예정 구독료 ₩20,000 제외/);

  assert.match(view([pay, txn({ amount: 1_100_000 })]).text, /₩100,000 넘었어요/);
  assert.match(view([pay, txn({ amount: 1_000_000 })]).text, /예산을 다 썼어요/);

  const noIncome = view([txn({})]);
  noIncome.get("region", "이번 달 지출");
  noIncome.get("button", "수입 기록하기");
  assert.equal(noIncome.all("img").length, 0);

  const empty = view([]);
  empty.get("button", "기록하기");
  assert.doesNotMatch(empty.text, /D-/);
});

test("최근 거래는 날짜와 분류를 적고 수정·삭제 버튼을 둔다", () => {
  const view = (txns: Txn[]) => render(h(RecentCard, {
    txns, today: TODAY, onOpenLedger: noop, onOpenTxn: noop, onDeleteTxn: async () => {},
  }));
  const filled = view([txn({}), txn({ id: 2, date: "2026-12-22", label: "", cat: "카페" })]);
  assert.match(filled.get("button", /^점심.*식비/).text, /오늘 · 식비.*−₩9,500/);
  assert.match(filled.get("button", /어제/).text, /^카페/);
  filled.get("button", "점심 −₩9,500 삭제");
  filled.get("button", "점심 −₩9,500 수정");
  assert.match(view([]).text, /아직 기록한 거래가 없어요/);
});

test("스티커 줄은 제목이 없으면 내용의 첫 줄을 제목으로 쓴다", () => {
  assert.deepEqual(stickyPreview({ title: "목표", text: "시안 끝내기" }), { title: "목표", body: "시안 끝내기" });
  assert.deepEqual(stickyPreview({ title: "", text: "우유\n빵\n과일" }), { title: "우유", body: "빵 과일" });
  assert.deepEqual(stickyPreview({ title: "", text: "우유" }), { title: "우유", body: "" });
  const note: StickyNote = { id: 1, color: "pink", title: "목표", text: "시안 끝내기", date: "오늘" };
  const button = render(h(StickyLine, { note, total: 3, onOpen: noop })).get("button", "스티커 메모 3장 · 메모 탭에서 전체 보기");
  assert.match(button.text, /목표.*시안 끝내기.*전체 3/);
});

test("할 일은 체크박스로 보이고 끝낸 일은 접혀 있다", () => {
  const tasks = (patch: Partial<ComponentProps<typeof TasksCard>> = {}) => render(h(TasksCard, {
    pending: [{ id: 1, text: "장보기", done: false, time: "오후 7:30" }],
    completed: [{ id: 2, text: "메일 답장", done: true }],
    draft: "", adding: false, announcement: "",
    onDraft: noop, onAdd: async () => {}, onToggle: async () => true, onRemove: async () => {},
    ...patch,
  }));

  const closed = tasks();
  assert.match(closed.get("region", "오늘 할 일").text, /1 \/ 2/);
  assert.equal(closed.all("checkbox").length, 1);
  assert.match(closed.get("checkbox").name, /장보기.*오후 7:30/);
  assert.equal(closed.get("button", "완료 1개").attrs["aria-expanded"], "false");
  closed.get("button", "장보기 삭제");
  assert.ok("disabled" in closed.get("button", "할 일 추가").attrs);

  const open = tasks({ initialOpen: true, draft: "산책" });
  assert.ok("checked" in open.get("checkbox", "메일 답장").attrs);
  assert.ok(!("disabled" in open.get("button", "할 일 추가").attrs));

  const empty = tasks({ pending: [], completed: [] });
  empty.field("새 할 일");
  assert.equal(empty.all("button", /완료/).length, 0);
});

test("예산에 딱 맞게 쓴 날의 제목은 넘었다고 하지 않는다", () => {
  assert.equal(budgetHeadline({ tone: "over", remaining: 0 }), "이번 달 예산을 다 썼어요");
  assert.equal(budgetHeadline({ tone: "over", remaining: -1 }), "이번 달 예산을 넘었어요");
});
