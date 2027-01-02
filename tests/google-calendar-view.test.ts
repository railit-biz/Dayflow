process.env.TZ = "Asia/Seoul";
import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { GoogleCalendarNotice } from "@/components/GoogleCalendarNotice";
import type { GoogleCalendarControl } from "@/data/useGoogleCalendar";
import { toCalendarEvents } from "@/lib/google-calendar/calendar-events";
import type { GoogleEvent } from "@/lib/google-calendar/types";
import { calendarMonth } from "@/screens/calendar/calendarMonth";
import { CalendarView } from "@/screens/calendar/CalendarView";
import { Upcoming } from "@/screens/home/Upcoming";
import { upcomingItems } from "@/screens/home/upcomingItems";
import { DayEvents } from "@/screens/mobile/tabs/calendar/DayEvents";
import { UpcomingCard } from "@/screens/mobile/tabs/home/UpcomingCard";
import { GoogleCalendarCard } from "@/screens/settings/sections/GoogleCalendarCard";

const noop = () => {};
const url = "https://www.google.com/calendar/event?eid=1";
const event = (start: string, end: string, patch: Partial<GoogleEvent> = {}): GoogleEvent =>
  ({ id: "c/1", title: "구글 회의", start, end, allDay: start.length === 10, url, ...patch });
const days = (item: GoogleEvent, from = "2027-01-01", to = "2027-01-31") =>
  toCalendarEvents([item], from, to).map(({ date, allDay, startTime, endTime }) => [date, allDay ? "종일" : `${startTime}~${endTime ?? ""}`]);

test("구글 일정을 보는 사람의 날짜와 시각으로 바꾼다", () => {
  assert.deepEqual(days(event("2027-01-01T16:30:00Z", "2027-01-01T17:00:00Z")), [["2027-01-02", "01:30~02:00"]]);
  assert.deepEqual(days(event("2027-01-05", "2027-01-06")), [["2027-01-05", "종일"]]);
});

test("여러 날 일정은 이어지고 보는 기간 밖은 버린다", () => {
  // 종일은 일정 하나로 두고 끝 날짜를 적는다. 구글의 끝은 마지막 날의 다음 날이다.
  const [trip] = toCalendarEvents([event("2026-12-30", "2027-01-03")], "2027-01-01", "2027-01-31");
  assert.deepEqual([trip.date, trip.endDate], ["2026-12-30", "2027-01-02"]);
  assert.deepEqual(days(event("2027-01-05T22:00:00+09:00", "2027-01-07T09:00:00+09:00")),
    [["2027-01-05", "22:00~"], ["2027-01-06", "종일"], ["2027-01-07", "00:00~09:00"]]);
  assert.deepEqual(days(event("2026-12-20", "2026-12-25")), []);
});

test("자정에 끝나거나 길이가 없는 일정은 시작한 날에만 나온다", () => {
  assert.deepEqual(days(event("2027-01-05T22:00:00+09:00", "2027-01-06T00:00:00+09:00")), [["2027-01-05", "22:00~00:00"]]);
  assert.deepEqual(days(event("2027-01-05T00:00:00+09:00", "2027-01-05T00:00:00+09:00")), [["2027-01-05", "00:00~"]]);
});

const google = toCalendarEvents([event("2027-01-05T10:00:00+09:00", "2027-01-05T11:00:00+09:00")], "2027-01-01", "2027-01-31");

test("캘린더의 구글 일정은 수정 대신 구글 캘린더로 연다", () => {
  const view = (problem: "failed" | "reconnect" | null) => render(h(CalendarView, {
    month: calendarMonth(google, "2027-01-05", "2027-01-05"), google: { connected: true, problem, retry: noop },
    onSelect: noop, onPrevious: noop, onNext: noop, onToday: noop, onAdd: noop, onEditEvent: noop,
  }));
  const pc = view(null);
  const link = pc.get("link", "구글 회의 구글 캘린더에서 열기");
  assert.equal(link.attrs.href, url);
  assert.match(link.attrs.rel, /noopener/);
  assert.equal(pc.all("button", "구글 회의 일정 수정").length, 0);
  pc.get("button", "1월 5일 오늘, 일정 1개: 구글 구글 회의");
  assert.match(pc.get("region", "2027년 1월 달력").text, /기타 구글 날짜를 끌면/);
  assert.match(view("failed").text, /구글 일정을 불러오지 못했어요/);

  const mobile = render(h(DayEvents, { date: "2027-01-05", today: "2027-01-05", events: google, status: "success", onAddEvent: noop, onEditEvent: noop }));
  assert.equal(mobile.get("link", "구글 회의 구글 캘린더에서 열기").attrs.href, url);
  assert.match(mobile.text, /구글/);
});

test("다가오는 일의 구글 일정도 구글 캘린더로 연다", () => {
  const items = upcomingItems({ events: google, subs: [], nextPayday: null, payAmount: 0, today: new Date(2027, 0, 5) });
  const pc = render(h(Upcoming, { items, today: "2027-01-05", reserved: 0, onEditEvent: noop }));
  assert.equal(pc.get("link", "구글 회의 구글 캘린더에서 열기").attrs.target, "_blank");
  const mobile = render(h(UpcomingCard, { items, onOpenCalendar: noop, onOpenEvent: noop, onOpenSub: noop }));
  assert.equal(mobile.get("link", /구글 회의/).attrs.href, url);
});

test("읽지 못한 까닭에 맞는 행동을 준다", () => {
  const notice = (problem: "failed" | "reconnect" | null) => render(h(GoogleCalendarNotice, { problem, onRetry: noop }));
  assert.equal(notice(null).html, "");
  notice("failed").get("button", "다시 시도");
  assert.equal(notice("reconnect").get("link", "다시 연결하기").attrs.href, "/dashboard/settings?tab=connections");
});

test("연결 카드는 상태마다 할 수 있는 일만 보여 준다", () => {
  const card = (patch: Partial<GoogleCalendarControl>) => render(h(GoogleCalendarCard, {
    state: "off", busy: false, error: "", retry: noop, connect: async () => {}, disconnect: async () => {}, ...patch,
  }));
  const buttons = (patch: Partial<GoogleCalendarControl>) => card(patch).all("button").map(({ name }) => name);
  assert.deepEqual(buttons({ state: "off" }), ["연결하기"]);
  assert.deepEqual(buttons({ state: "on" }), ["구글 캘린더 연결 끊기"]);
  assert.deepEqual(buttons({ state: "reconnect" }), ["다시 연결", "구글 캘린더 연결 끊기"]);
  assert.deepEqual(buttons({ state: "error" }), ["다시 확인"]);
  for (const state of ["demo", "loading", "closed"] as const) assert.deepEqual(buttons({ state }), []);
  assert.match(card({ state: "closed" }).text, /준비중/);
  assert.equal(card({ error: "연결을 끊지 못했어요." }).get("alert").text, "연결을 끊지 못했어요.");
});
