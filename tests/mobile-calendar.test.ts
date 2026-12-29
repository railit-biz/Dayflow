import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import type { Status } from "@/data/store";
import { DayEvents } from "@/screens/mobile/tabs/calendar/DayEvents";
import { MonthCard } from "@/screens/mobile/tabs/calendar/MonthCard";
import { daySummary, dotColors, eventDetail, monthEvents, moveMonth } from "@/screens/mobile/tabs/calendar/monthEvents";
import type { CalendarEvent } from "@/types";

const noop = () => {};
const TODAY = "2026-12-23";
const event = (patch: Partial<CalendarEvent>): CalendarEvent => ({ id: "e", title: "회의", date: TODAY, ...patch });

test("그 달의 일정을 날짜별로 묶고 하루 안에서는 종일을 먼저 둔다", () => {
  const month = monthEvents([
    event({ id: "late", title: "저녁", startTime: "19:00" }),
    event({ id: "early", title: "아침", startTime: "09:00" }),
    event({ id: "all", title: "휴가", allDay: true }),
    event({ id: "week", title: "운동", date: "2026-12-16", startTime: "20:00", repeat: "매주" }),
    event({ id: "next", title: "다음 달", date: "2027-01-01" }),
  ], "2026-12-01");
  assert.deepEqual(month.get(TODAY)?.map((e) => e.title), ["휴가", "아침", "저녁", "운동"]);
  assert.deepEqual([...month.keys()].sort(), ["2026-12-16", TODAY, "2026-12-30"]);
});

test("달을 옮기면 1일, 이번 달로 돌아오면 오늘을 고른다", () => {
  assert.equal(moveMonth(TODAY, 1, TODAY), "2027-01-01");
  assert.equal(moveMonth("2027-01-31", -1, TODAY), TODAY);
  assert.equal(moveMonth("2026-03-31", -1, TODAY), "2026-02-01");
});

test("점은 분류마다 하나씩 세 개까지 찍는다", () => {
  const cats = (...list: string[]) => dotColors(list.map((cat) => event({ cat })));
  assert.deepEqual(cats("업무", "업무", "개인"), ["var(--cat-work)", "var(--cat-me)"]);
  assert.equal(cats("업무", "개인", "운동", "금융").length, 3);
});

test("상세 줄과 고른 날 요약은 있는 것만 적는다", () => {
  assert.equal(eventDetail(event({ cat: "업무", place: "온라인", repeat: "매주" })), "업무 · 온라인 · 매주 반복");
  assert.equal(eventDetail(event({ repeat: "none" })), "");
  assert.equal(daySummary(TODAY, TODAY, 2), "수요일 · 오늘 · 2건");
  assert.equal(daySummary("2026-12-24", TODAY, 0), "목요일");
});

test("달력은 오늘과 고른 날, 일정 수를 이름과 상태로 알린다", () => {
  const events = monthEvents([event({ date: "2026-12-24" })], "2026-12-01");
  const view = render(h(MonthCard, { date: "2026-12-24", today: TODAY, events, onDateChange: noop }));
  view.get("region", "2026년 12월");
  assert.equal(view.all("button", /^12월 \d+일/).length, 31);
  assert.equal(view.get("button", "12월 23일 오늘").attrs["aria-current"], "date");
  assert.equal(view.get("button", "12월 24일, 일정 1건").attrs["aria-pressed"], "true");
  assert.equal(view.get("button", "오늘").attrs["aria-disabled"], undefined);

  const onToday = render(h(MonthCard, { date: TODAY, today: TODAY, events, onDateChange: noop }));
  assert.equal(onToday.get("button", "오늘").attrs["aria-disabled"], "true");
});

test("고른 날 목록은 일정·빈 날·불러오는 중·실패를 구분한다", () => {
  const view = (events: CalendarEvent[], status: Status = "success") => render(h(DayEvents, {
    date: "2026-12-24", today: TODAY, events, status, onAddEvent: noop, onEditEvent: noop,
  }));
  const filled = view([
    event({ id: "1", title: "디자인 리뷰", cat: "업무", place: "온라인", startTime: "14:00", endTime: "15:00" }),
    event({ id: "2", title: "휴가", allDay: true, startTime: "09:00", endTime: "18:00" }),
  ]);
  filled.get("heading", "12월 24일 목요일 · 2건");
  assert.match(filled.get("button", /디자인 리뷰/).text, /14:00.*~15:00.*업무 · 온라인/);
  assert.doesNotMatch(filled.get("button", /휴가/).text, /18:00/);

  const empty = view([]);
  assert.match(empty.text, /일정이 없어요/);
  empty.get("button", "일정 추가");
  assert.match(view([], "loading").get("status").text, /불러오고 있어요/);
  assert.match(view([], "error").get("alert").text, /불러오지 못했어요/);
});
