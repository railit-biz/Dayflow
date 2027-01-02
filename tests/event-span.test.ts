process.env.TZ = "Asia/Seoul";
import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { CalendarEventRow } from "@/components/CalendarEventRow";
import { toDomain, toRow } from "@/data/source/mappers/events";
import { expandEvents } from "@/lib/event-occurrences";
import { moveSpanEnd, spanDays, spanEnd, spanError, spanLabel } from "@/lib/event-span";
import { calendarMonth, cellTime } from "@/screens/calendar/calendarMonth";
import { upcomingItems } from "@/screens/home/upcomingItems";
import { eventDraft, eventErrors, initialEventValues } from "@/screens/mobile/sheets/event/eventForm";
import type { CalendarEvent } from "@/types";

const trip: CalendarEvent = { id: "t", title: "여행", date: "2027-01-30", endDate: "2027-02-02", allDay: true };

test("종일이고 반복하지 않을 때만 여러 날로 이어진다", () => {
  assert.equal(spanEnd(trip), "2027-02-02");
  for (const patch of [{ allDay: false }, { repeat: "매주" as const }, { endDate: "2027-01-30" }, { endDate: "2027-01-01" }, { endDate: "" }]) {
    assert.equal(spanEnd({ ...trip, ...patch }), undefined);
    assert.equal(spanDays({ ...trip, ...patch }), 1);
  }
  assert.equal(spanDays(trip), 4);
  assert.equal(spanLabel(trip), "1월 30일~2월 2일");
  assert.equal(spanLabel({ ...trip, date: "2027-02-01" }), "2월 1일~2일");
});

test("시작을 옮기면 길이를 지키고, 끝이 시작보다 빠르면 알린다", () => {
  assert.equal(moveSpanEnd("2027-01-30", "2027-02-02", "2027-02-27"), "2027-03-02");
  assert.equal(moveSpanEnd("2027-01-30", "", "2027-02-27"), "");
  assert.equal(spanError({ ...trip, endDate: "2027-01-29" }), "끝 날짜가 시작보다 빨라요.");
  assert.equal(spanError({ ...trip, endDate: "2027-01-29", allDay: false }), "");
});

test("DB 에는 마지막 날 0시로 저장하고 그대로 되살린다", () => {
  const row = toRow(trip, "user");
  assert.equal(row.ends_at, "2027-02-01T15:00:00.000Z");
  const read = (patch: object) => toDomain({ id: "t", created_at: "", description: null, ...row, ...patch } as Parameters<typeof toDomain>[0]);
  assert.deepEqual([read({}).date, read({}).endDate, read({}).endTime], ["2027-01-30", "2027-02-02", undefined]);
  assert.ok(!("endDate" in read({ ends_at: null })));
  // 시각이 있는 일정의 끝은 그대로 끝 시각이다.
  assert.equal(toRow({ ...trip, allDay: false, startTime: "10:00", endTime: "11:00" }, "user").ends_at, "2027-01-30T02:00:00.000Z");
});

test("달력은 보이는 달의 날마다 그리되 일정 수는 하나로 센다", () => {
  assert.deepEqual(expandEvents([trip], "2027-02-01", "2027-02-28").map(({ date }) => date), ["2027-02-01", "2027-02-02"]);
  assert.deepEqual(expandEvents([trip], "2027-02-03", "2027-02-28"), []);
  for (const day of ["2027-01-15", "2027-02-02"]) assert.equal(calendarMonth([trip], day, "2027-01-02").total, 1);
  assert.equal(calendarMonth([trip], "2027-02-02", "2027-01-02").day.events.length, 1);
  assert.equal(cellTime(trip), "종일 ~2월 2일");
  assert.equal(cellTime({ ...trip, date: "2027-02-01" }), "종일 ~2일");
  assert.match(render(h(CalendarEventRow, { event: trip })).text, /1월 30일~2월 2일 여행/);
});

test("다가오는 일에는 한 줄만, 이미 시작했으면 오늘에 둔다", () => {
  const list = (today: Date) => upcomingItems({ events: [trip], subs: [], nextPayday: null, payAmount: 0, today });
  assert.deepEqual(list(new Date(2027, 0, 25)).map(({ date }) => date), ["2027-01-30"]);
  assert.deepEqual(list(new Date(2027, 1, 1)).map(({ dayLabel }) => dayLabel), ["오늘"]);
});

test("모바일 폼은 끝 날짜를 저장하고 종일을 끄거나 반복하면 버린다", () => {
  const values = initialEventValues(trip, "2027-01-02");
  assert.equal(eventDraft(values, trip).endDate, "2027-02-02");
  assert.equal(eventDraft({ ...values, allDay: false }, trip).endDate, undefined);
  assert.equal(eventDraft({ ...values, repeat: "매일" }, trip).endDate, undefined);
  assert.equal(eventErrors({ ...values, endDate: "2027-01-01" }).endDate, "끝 날짜가 시작보다 빨라요.");
});
