import assert from "node:assert/strict";
import test from "node:test";
import { calendarMonth, cellTime, moveMonth } from "@/screens/calendar/calendarMonth";
import type { CalendarEvent } from "@/types";

const today = "2026-12-23";
const event = (id: string, date: string, over: Partial<CalendarEvent> = {}): CalendarEvent =>
  ({ id, title: id, date, cat: "업무", ...over });

test("달 이름과 고른 날, 반복을 펼친 일정 수를 만든다", () => {
  const month = calendarMonth([
    event("회의", "2026-12-02", { repeat: "매주" }),
    event("마감", "2026-12-24"),
    event("지난달", "2026-11-30"),
  ], "2026-12-24", today);
  assert.equal(month.title, "2026년 12월");
  assert.equal(month.total, 6);
  assert.equal(month.day.title, "12월 24일 목요일");
  assert.deepEqual(month.day.events.map((item) => item.event.id), ["마감"]);
  assert.equal(month.day.today, false);
  assert.equal(month.cells.length, 35);
  // 앞뒤 달 칸에는 일정을 그리지 않는다.
  assert.deepEqual(month.cells.filter((cell) => cell.muted).flatMap((cell) => cell.events), []);
});

test("날짜 칸은 오늘과 고른 날, 넘친 일정 수를 이름과 함께 담는다", () => {
  const busy = ["가", "나", "다", "라", "마"].map((id) => event(id, today));
  const { cells } = calendarMonth([...busy, event("분류 없음", "2026-12-01", { cat: undefined })], today, today);
  const cell = cells.find((item) => item.date === today);
  assert.ok(cell?.today && cell.selected);
  assert.equal(cell.dow, 3);
  assert.equal(cell.events.length, 3);
  assert.equal(cell.more, 2);
  assert.equal(cell.label, "12월 23일 오늘, 일정 5개: 업무 가, 업무 나, 업무 다");
  assert.equal(cells.find((item) => item.date === "2026-12-01")?.label, "12월 1일, 일정 1개: 분류 없음");
  assert.equal(cells.filter((item) => item.selected).length, 1);
});

test("달을 옮기면 오늘이 든 달은 오늘, 아니면 1일을 고른다", () => {
  assert.equal(moveMonth("2026-12-31", 1, today), "2027-01-01");
  assert.equal(moveMonth("2026-12-31", -1, today), "2026-11-01");
  assert.equal(moveMonth("2027-01-31", -1, today), today);
});

test("시각 자리에는 시작 시각, 종일, 시간 미정 가운데 하나를 적는다", () => {
  assert.equal(cellTime({ startTime: "15:00" }), "15:00");
  assert.equal(cellTime({ startTime: "15:00", allDay: true }), "종일");
  assert.equal(cellTime({}), "시간 미정");
});
