import assert from "node:assert/strict";
import test from "node:test";
import { SUBSCRIPTION_SEEDS, monthlyTotal } from "@/data/subscriptions";
import {
  billingWeek, dueLabel, isDueSoon, nextPayment, sortSubRows, subRows, subsPhase, subsSummary, weekTotal,
} from "@/screens/subs/subsModel";
import type { Subscription } from "@/types";

const today = new Date(2026, 11, 29);
const sub = (over: Partial<Subscription>): Subscription => ({
  id: over.name ?? "id", name: "음악", cat: "음악", price: 1000, cycle: "월", day: 29, status: "active", ...over,
});

test("월·연 묶음의 합은 큰 숫자와 같고 일시정지는 빠진다", () => {
  const subs = [
    sub({ price: 5000 }),
    sub({ price: 22000, cycle: "년", next: "01.19", day: 19 }),
    sub({ price: 9000, status: "paused" }),
  ];
  assert.deepEqual(subsSummary(subs), {
    activeCount: 2, pausedCount: 1, perMonth: 6833, perYear: 82000,
    monthly: { count: 1, total: 5000 }, yearly: { count: 1, total: 1833 },
  });
  const demo = subsSummary(SUBSCRIPTION_SEEDS);
  assert.equal(demo.perMonth, monthlyTotal(SUBSCRIPTION_SEEDS));
  assert.equal(demo.perMonth, 225_323);
  assert.equal(demo.perYear, 2_703_880);
});

test("다음 결제일과 남은 날은 해를 넘겨도 맞는다", () => {
  const rows = subRows([
    sub({ day: 29 }), sub({ day: 2 }), sub({ cycle: "년", next: "01.19", day: 19 }), sub({ day: undefined }),
  ], today);
  assert.deepEqual(rows.map(({ due, nextDate }) => [due, nextDate]), [
    [0, "12월 29일"], [4, "1월 2일"], [21, "1월 19일"], [null, null],
  ]);
  assert.deepEqual([0, 1, 2].map(dueLabel), ["오늘 결제", "내일 결제", "2일 뒤 결제"]);
  assert.deepEqual([3, 4].map(isDueSoon), [true, false]);
});

test("어떤 순서로 놓아도 일시정지는 뒤에, 결제일을 모르면 사용 중의 끝에 둔다", () => {
  const rows = subRows([
    sub({ name: "정지", price: 99999, status: "paused" }),
    sub({ name: "모름", price: 3000, day: undefined }),
    sub({ name: "나중", price: 1000, day: 31 }),
    sub({ name: "가까움", price: 2000, day: 30 }),
  ], today);
  const names = (key: "due" | "price" | "name") => sortSubRows(rows, key).map((row) => row.sub.name);
  assert.deepEqual(names("due"), ["가까움", "나중", "모름", "정지"]);
  assert.deepEqual(names("price"), ["모름", "가까움", "나중", "정지"]);
  assert.deepEqual(names("name"), ["가까움", "나중", "모름", "정지"]);
  assert.equal(nextPayment(rows)?.sub.name, "가까움");
  assert.equal(nextPayment(rows.filter((row) => row.paused || row.due === null)), undefined);
});

test("앞으로 7일은 오늘부터 이어지고 사용 중인 결제만 담는다", () => {
  const week = billingWeek(subRows([
    sub({ name: "오늘", day: 29, price: 100 }),
    sub({ name: "마지막", day: 4, price: 200 }),
    sub({ name: "여드레", day: 5, price: 400 }),
    sub({ name: "정지", day: 29, price: 800, status: "paused" }),
  ], today), today);
  assert.deepEqual(week.map((day) => `${day.label} ${day.day}`), ["오늘 29", "수 30", "목 31", "금 1", "토 2", "일 3", "월 4"]);
  assert.deepEqual(week.map((day) => day.items.map((item) => item.name).join()), ["오늘", "", "", "", "", "", "마지막"]);
  assert.equal(weekTotal(week), 300);
});

test("오류가 먼저이고, 목록이 있으면 다시 불러오는 중에도 목록을 보여 준다", () => {
  assert.equal(subsPhase("error", false, 3), "error");
  assert.equal(subsPhase("loading", true, 0), "loading");
  assert.equal(subsPhase("loading", true, 3), "ready");
  assert.equal(subsPhase("success", false, 0), "empty");
});
