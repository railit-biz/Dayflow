import assert from "node:assert/strict";
import test from "node:test";
import { groupUpcoming, upcomingItems, type UpcomingSource } from "@/screens/home/upcomingItems";
import type { CalendarEvent, Subscription } from "@/types";

const today = new Date(2026, 11, 23, 15, 30);
const event = (id: string, date: string, patch: Partial<CalendarEvent> = {}) =>
  ({ id, title: id, date, ...patch }) as CalendarEvent;
const sub = (id: string, day: number, patch: Partial<Subscription> = {}) =>
  ({ id, name: id, price: 1000, day, cycle: "월", status: "active", ...patch }) as Subscription;
const items = (patch: Partial<UpcomingSource>) =>
  upcomingItems({ events: [], subs: [], nextPayday: null, payAmount: 0, today, ...patch });
const keys = (patch: Partial<UpcomingSource>) => items(patch).map((item) => item.key);

test("같은 날은 월급, 결제, 일정(시간순) 차례다", () => {
  assert.deepEqual(keys({
    events: [
      event("late", "2026-12-24", { startTime: "19:00" }),
      event("early", "2026-12-24", { startTime: "09:00" }),
      event("today", "2026-12-23", { startTime: "20:00" }),
    ],
    subs: [sub("music", 24)],
    nextPayday: new Date(2026, 11, 24),
    payAmount: 3_000_000,
  }), ["e-today-2026-12-23", "payday", "s-music", "e-early-2026-12-24", "e-late-2026-12-24"]);
});

test("오늘을 포함한 14일까지만 보고 멈춘 구독은 뺀다", () => {
  assert.deepEqual(keys({
    events: [event("past", "2026-12-22"), event("last", "2027-01-05"), event("far", "2027-01-06")],
    subs: [sub("last", 5), sub("far", 6), sub("paused", 24, { status: "paused" })],
  }), ["s-last", "e-last-2027-01-05"]);
});

test("월급일은 알 때만 넣고 14일보다 멀어도 보인다", () => {
  assert.deepEqual(items({}), []);
  const nextPayday = new Date(2027, 0, 21);
  assert.deepEqual(items({ nextPayday, payAmount: 3_000_000 }), [
    { kind: "payday", key: "payday", date: nextPayday, amount: 3_000_000 },
  ]);
});

test("최대 여섯 줄이다", () => {
  assert.equal(items({ events: Array.from({ length: 9 }, (_, i) => event(String(i), "2026-12-24")) }).length, 6);
});

test("날짜별로 묶고 오늘, 내일, 다음 달을 구분해 적는다", () => {
  const rows = items({
    events: ["2026-12-23", "2026-12-24", "2026-12-24", "2026-12-25", "2027-01-02"].map((date, i) => event(String(i), date)),
  });
  assert.deepEqual(groupUpcoming(rows, today).map(({ key, label, items: list }) => [key, label, list.length]), [
    ["2026-12-23", "오늘 · 23일 수", 1],
    ["2026-12-24", "내일 · 24일 목", 2],
    ["2026-12-25", "25일 금", 1],
    ["2027-01-02", "1월 2일 토", 1],
  ]);
});
