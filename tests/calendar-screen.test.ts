import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { CalendarEventRow } from "@/components/CalendarEventRow";
import { calendarMonth } from "@/screens/calendar/calendarMonth";
import { CalendarView } from "@/screens/calendar/CalendarView";
import { EventForm } from "@/screens/calendar/EventForm";
import { EventQuick } from "@/screens/calendar/EventQuick";
import type { CalendarEvent, EventDraft } from "@/types";

const noop = () => {};
const today = new Date(2026, 11, 23);
const review: CalendarEvent = {
  id: "1", title: "디자인 리뷰", date: "2026-12-24", startTime: "14:00", endTime: "15:00",
  cat: "업무", place: "온라인", repeat: "매주",
};

const screen = (selected: string, events: CalendarEvent[] = [review]) => render(h(CalendarView, {
  month: calendarMonth(events, selected, "2026-12-23"), google: { connected: false, problem: null, retry: noop },
  onSelect: noop, onPrevious: noop, onNext: noop, onToday: noop, onAdd: noop, onEditEvent: noop,
}));

test("캘린더는 고른 날의 일정에 시각과 반복, 분류를 글자로 적는다", () => {
  const view = screen("2026-12-24");
  assert.match(view.text, /12월 일정 2개/);
  const month = view.get("region", "2026년 12월 달력");
  assert.match(month.text, /일정 분류 업무 개인 운동 금융 기타 날짜를 끌면/);
  const day = view.get("region", "12월 24일 목요일");
  assert.match(day.text, /일정 1개 14:00–15:00 · 매주 반복 · 업무 디자인 리뷰 온라인/);
  assert.ok(view.get("button", "디자인 리뷰 일정 수정"));
  assert.ok(view.get("button", "이 날에 일정 추가"));
  assert.equal(view.get("button", "12월 24일, 일정 1개: 업무 디자인 리뷰").attrs["aria-pressed"], "true");
  assert.equal(view.get("button", "12월 23일 오늘").attrs["aria-current"], "date");
});

test("일정이 없는 오늘에는 빈 문구를 두고 추가 버튼은 하나만 둔다", () => {
  const view = screen("2026-12-23", []);
  assert.match(view.get("region", "12월 23일 수요일").text, /오늘 · 일정 0개 일정이 없어요 여유로운 하루를 보내세요\./);
  assert.equal(view.all("button", /에 일정 추가$/).length, 1);
});

test("일정 줄은 홈에서 제목을 먼저, 캘린더에서 시각을 먼저 적는다", () => {
  assert.equal(render(h(CalendarEventRow, { event: review })).text, "14:00–15:00 · 매주 반복 · 업무 디자인 리뷰 온라인");
  assert.equal(
    render(h(CalendarEventRow, { event: { ...review, repeat: "none" }, compact: true, upcoming: true, dateLabel: "12/24 (목)" })).text,
    "디자인 리뷰 12/24 (목) · 14:00–15:00 · 업무 곧",
  );
});

const action = (over = {}) => ({ busy: false, error: "", run: async () => {}, close: noop, clearError: noop, ...over });
const quick = (initialText: string, over = {}) => render(h(EventQuick, {
  action: action(over), today, initialText, onSave: async () => {}, onDetailed: noop,
}));

test("빠른 일정은 해석한 결과를 보여 주고, 읽지 못하면 이유를 알리고 저장을 막는다", () => {
  const ready = quick("내일 오후 3시 팀 스탠드업");
  assert.match(ready.text, /팀 스탠드업 12월 24일 \(목\) · 오후 3:00 업무/);
  assert.equal(ready.get("button", "저장하기").attrs.disabled, undefined);
  assert.equal(ready.get("list", "이렇게 적어보세요").tag, "ul");

  assert.notEqual(quick("").get("button", "저장하기").attrs.disabled, undefined);
  const wrong = quick("2/30 회의");
  assert.equal(wrong.get("alert").text, "달력에 있는 날짜를 적어 주세요.");
  assert.notEqual(wrong.get("button", "저장하기").attrs.disabled, undefined);
  assert.equal(wrong.get("button", "자세히 입력").attrs.disabled, undefined);

  assert.notEqual(quick("내일 회의", { busy: true }).get("button", "저장 중…").attrs.disabled, undefined);
  assert.equal(quick("내일 회의", { error: "저장하지 못했어요." }).get("alert").text, "저장하지 못했어요.");
});

const form = (draft: EventDraft, onBack?: () => void) => render(h(EventForm, {
  action: action(), draft, today, onSave: async () => {}, onDelete: async () => {}, onBack,
}));

test("새 일정은 기본 시간을 채우고, 빠른 입력에서 왔을 때만 되돌아가는 버튼을 둔다", () => {
  const view = form({ title: "회의" }, noop);
  assert.ok(view.get("heading", "일정 추가"));
  assert.equal(view.field("날짜").attrs.value, "2026-12-23");
  assert.deepEqual([view.field("시작").attrs.value, view.field("끝").attrs.value], ["14:00", "15:00"]);
  assert.ok(view.get("checkbox", "하루 종일"));
  assert.ok(view.get("button", "장소·메모 적기"));
  assert.ok(view.get("button", "한 줄로 적기"));
  assert.equal(view.all("button", "삭제").length, 0);
  assert.equal(form({ date: "2026-12-24" }).all("button", "한 줄로 적기").length, 0);
});

test("일정 수정은 저장된 값과 삭제를 보여 주고 없는 시간을 채우지 않는다", () => {
  const view = form(review);
  assert.equal(view.field("장소").attrs.value, "온라인");
  assert.equal(view.get("button", "매주").attrs["aria-pressed"], "true");
  assert.ok(view.get("button", "삭제"));
  assert.ok(view.get("button", "저장하기"));
  assert.equal(form({ id: "2", title: "마감", date: "2026-12-24" }).field("시작").attrs.value, "");
  assert.equal(form({ ...review, allDay: true }).all("textbox", "시작").length, 0);
  assert.match(form({ ...review, endTime: "13:00" }).get("alert").text, /끝나는 시간이 시작보다 늦어야 해요/);
});
