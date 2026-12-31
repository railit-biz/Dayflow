import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { searchDate, searchGroups, type SearchHits } from "@/components/SearchOverlay/searchEntries";
import { SearchFrame } from "@/components/SearchOverlay/SearchFrame";
import { SearchResults } from "@/components/SearchOverlay/SearchResults";
import type { CalendarEvent, Txn } from "@/types";

const TODAY = "2026-12-23";
const none: SearchHits = { txnHits: [], eventHits: [], memoHits: [], subHits: [], stickyHits: [], todoHits: [] };
const txn = (id: number, patch: Partial<Txn> = {}): Txn =>
  ({ id, date: "2026-12-15", label: `거래 ${id}`, amount: -3200, type: "out", cat: "식비", ...patch });
const event = (id: string, patch: Partial<CalendarEvent> = {}): CalendarEvent =>
  ({ id, title: `일정 ${id}`, date: "2026-12-24", startTime: "14:00", ...patch });
const noop = () => {};
const results = (props: Pick<Parameters<typeof SearchResults>[0], "groups" | "cursor">) =>
  render(h(SearchResults, { ...props, onPick: noop, onHover: noop, onMore: noop }));

test("올해 날짜는 월·일과 요일, 다른 해는 연도까지 적는다", () => {
  assert.equal(searchDate("2026-12-15", TODAY), "12.15 화");
  assert.equal(searchDate("2027-01-10", TODAY), "2027.01.10 일");
});

test("검색어가 없으면 바로가기 여섯 개만 보이고 더 보기는 없다", () => {
  const { groups, entries } = searchGroups("", none, {}, TODAY);
  assert.deepEqual(groups.map((group) => [group.heading, group.hits.length, group.moreLabel]), [["바로가기", 6, undefined]]);
  assert.equal(entries[0].label, "홈");
});

test("분류마다 처음 세 개를 보이고 화면 순서와 화살표 순서가 같다", () => {
  const hits: SearchHits = {
    ...none,
    txnHits: [1, 2, 3, 4, 5].map((id) => txn(id)),
    eventHits: [event("1")],
    memoHits: [{ id: 1, title: "회의", body: "", folder: "work", tags: [], starred: false, pinned: false, updated: "", word: 0 }],
    subHits: [{ id: 1, name: "디자인 툴", cat: "업무", price: 12000, cycle: "월", status: "active" }],
  };
  const first = searchGroups("없는페이지", hits, {}, TODAY);
  assert.deepEqual(first.groups.map(({ heading, start, moreLabel }) => [heading, start, moreLabel]), [
    ["거래 · 5개", 0, "거래 더 보기"],
    ["일정 · 1개", 3, undefined],
    ["메모 · 1개", 4, undefined],
    ["구독 · 1개", 5, undefined],
  ]);
  assert.equal(first.total, 8);
  assert.deepEqual(first.entries.map(({ type }) => type), ["txn", "txn", "txn", "event", "memo", "sub"]);

  const more = searchGroups("없는페이지", hits, { txn: 23 }, TODAY);
  assert.deepEqual(more.groups.map(({ start, moreLabel }) => [start, moreLabel]), [[0, undefined], [5, undefined], [6, undefined], [7, undefined]]);
});

test("거래와 일정 줄은 날짜와 값을 보이고 결제수단은 넣지 않는다", () => {
  const { entries } = searchGroups("없는페이지", {
    ...none,
    txnHits: [txn(1, { type: "in", amount: 450000, cat: "부수입", counterparty: "디자인 프로젝트", pay: "현대카드" }), txn(2)],
    eventHits: [event("1", { place: "온라인" }), event("2", { date: "2027-01-10", startTime: undefined, cat: "금융" }), event("3", { allDay: true })],
  }, {}, TODAY);
  assert.deepEqual(entries.map(({ sub, value, valueTone }) => [sub, value, valueTone]), [
    ["12.15 화 · 부수입 · 디자인 프로젝트", "+₩450,000", "income"],
    ["12.15 화 · 식비", "−₩3,200", "expense"],
    ["온라인", "12.24 목 14:00", undefined],
    ["금융", "2027.01.10 일", undefined],
    ["", "12.24 목 종일", undefined],
  ]);
});

test("페이지 다음에는 이름이 맞는 분류를 먼저 두고 화살표 순서도 따른다", () => {
  const { groups, entries } = searchGroups("장보기", {
    ...none,
    txnHits: [txn(1, { label: "이마트", memo: "주말 장보기" })],
    todoHits: [{ id: 1, text: "장보기", done: false }],
  }, {}, TODAY);
  assert.deepEqual(groups.map(({ heading, start }) => [heading, start]), [["할 일 · 1개", 0], ["거래 · 1개", 1]]);
  assert.deepEqual(entries.map(({ sub }) => sub), ["오늘 할 일", "12.15 화 · 식비 · 메모: 주말 장보기"]);
});

test("결과는 분류 이름의 영역으로 묶이고 고른 줄만 표시된다", () => {
  const { groups } = searchGroups("없는페이지", { ...none, txnHits: [1, 2, 3, 4].map((id) => txn(id)) }, {}, TODAY);
  const view = results({ groups, cursor: 1 });
  view.get("region", "거래 · 4개");
  view.get("button", "거래 더 보기");
  assert.deepEqual(view.all("button", /^거래 \d/).map(({ attrs }) => attrs["data-active"]), ["false", "true", "false"]);
  assert.ok(results({ groups: [], cursor: 0 }).text.includes("검색 결과가 없어요"));
});

test("검색창은 개수를 보여 주되 낭독 영역은 하나만 둔다", () => {
  const props = {
    label: "빠른 검색", inputLabel: "검색어 입력", placeholder: "검색", query: "디자인", announcement: "검색 결과 23개",
    activeKey: "", shortcutHint: "다시 열기", onQuery: noop, onKeyDown: noop, onClose: noop, children: null,
  };
  const view = render(h(SearchFrame, { ...props, count: 23 }));
  assert.equal(view.get("dialog", "빠른 검색").attrs["aria-modal"], "true");
  assert.equal(view.get("status").text, "검색 결과 23개");
  assert.ok(view.text.includes("결과 23개"));
  view.get("textbox", "검색어 입력");
  view.get("button", "닫기");
  assert.ok(!render(h(SearchFrame, { ...props, announcement: "" })).text.includes("결과"));
});
