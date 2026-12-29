import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { parseEvent } from "@/lib/event-parse";
import {
  eventCategories, eventDraft, eventErrors, initialEventValues, parsedEventValues,
} from "@/screens/mobile/sheets/event/eventForm";
import { EventFields, type EventFieldsProps } from "@/screens/mobile/sheets/event/EventFields";
import type { CalendarEvent } from "@/types";

const noop = () => {};
const today = new Date(2026, 11, 23);
const blank = initialEventValues(undefined, "2026-12-24");
const old: CalendarEvent = {
  id: "e1", title: "치과", date: "2026-12-24", startTime: "09:00", cat: "병원", color: "#4a8d5a", alarm: 10, repeat: "none",
};

const view = (props: Partial<EventFieldsProps> = {}) =>
  render(h(EventFields, { id: "event", values: blank, errors: {}, onChange: noop, onSubmit: noop, ...props }));

test("새 일정은 고른 날짜와 10~11시로 시작하고 수정은 저장된 값을 그대로 연다", () => {
  assert.deepEqual([blank.date, blank.start, blank.end, blank.cat], ["2026-12-24", "10:00", "11:00", "업무"]);
  const edit = initialEventValues(old, "2027-01-01");
  assert.deepEqual([edit.date, edit.start, edit.end, edit.cat], ["2026-12-24", "09:00", "", "병원"]);
});

test("한 줄에서 읽은 값으로 칸을 채운다", () => {
  const filled = parsedEventValues(parseEvent("내일 23:30 팀 미팅", today));
  assert.deepEqual(filled, {
    title: "팀 미팅", date: "2026-12-24", allDay: false, start: "23:30", end: "", cat: "업무", repeat: "none",
  });
});

test("제목·날짜·시간 오류를 칸마다 나눠 알린다", () => {
  assert.deepEqual(eventErrors({ ...blank, title: "회의" }), {});
  const errors = eventErrors({ ...blank, title: " ", date: "", start: "11:00", end: "10:00" });
  assert.deepEqual(Object.keys(errors), ["title", "date", "end"]);
  assert.equal(eventErrors({ ...blank, title: "회의", start: "" }).start, "시작 시간을 적어 주세요");

  const shown = view({ errors });
  assert.equal(shown.description(shown.field("제목")), "제목을 적어 주세요");
  assert.equal(shown.description(shown.field("날짜")), "날짜를 골라 주세요");
  assert.equal(shown.description(shown.field("끝")), "끝나는 시간이 시작보다 늦어야 해요");
});

test("저장할 값은 종일이면 시간을 비우고, 폼에 없는 값과 바꾸지 않은 분류의 색을 지킨다", () => {
  const values = initialEventValues(old, "");
  const kept = eventDraft({ ...values, allDay: true, memo: "  " }, old);
  assert.deepEqual(
    [kept.id, kept.alarm, kept.color, kept.startTime, kept.endTime, kept.memo],
    ["e1", 10, "#4a8d5a", undefined, undefined, undefined],
  );
  assert.equal(eventDraft({ ...values, cat: "금융" }, old).color, "var(--cat-money)");
  assert.equal("id" in eventDraft({ ...blank, title: "회의" }), false);
});

test("종일이면 시간 칸을 숨기고, 수정에는 빠르게 적기가 없다", () => {
  assert.equal(view().field("시작").attrs.type, "time");
  const allDay = view({ values: { ...blank, allDay: true } });
  assert.equal(allDay.get("button", "종일").attrs["aria-pressed"], "true");
  assert.equal(allDay.all("group", "시간").length, 1);
  assert.doesNotMatch(allDay.html, /type="time"/);
  assert.equal(allDay.all("textbox", "빠르게 적기").length, 0);
});

test("빠르게 적기는 읽은 내용을 보여 주고 틀린 날짜에서는 채우기를 막는다", () => {
  const quick = (text: string) => view({
    quick: { text, onChange: noop, parsed: text ? parseEvent(text, today) : null, onApply: noop },
  });
  assert.notEqual(quick("").get("button", "채우기").attrs.disabled, undefined);
  const good = quick("내일 오후 3시 팀 미팅");
  assert.equal(good.get("button", "채우기").attrs.disabled, undefined);
  assert.match(good.text, /팀 미팅 · 12월 24일 \(목\) · 오후 3:00 · 업무/);
  const bad = quick("2/30 회의");
  assert.notEqual(bad.get("button", "채우기").attrs.disabled, undefined);
  assert.match(bad.description(bad.field("빠르게 적기")), /달력에 있는 날짜/);
});

test("예전 분류도 이름과 함께 고른 채로 남는다", () => {
  assert.deepEqual(eventCategories("병원").slice(0, 2), ["병원", "업무"]);
  assert.equal(eventCategories("업무").length, 5);
  const shown = view({ values: initialEventValues(old, ""), savedColor: old.color });
  assert.equal(shown.get("button", "병원").attrs["aria-pressed"], "true");
});
