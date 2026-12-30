import assert from "node:assert/strict";
import test from "node:test";
import {
  byName, eventReason, matchesEvent, matchesMemo, matchesTransaction, searchGroup, transactionReason, transactionSummary,
  memoLine, stickyLine, byRank, withStart,
} from "@/data/recordSearch";
import { searchGroups } from "@/screens/mobile/sheets/search/searchGroups";
import type { MemoDoc, Txn } from "@/types";

test("메모 미리보기 뒤의 본문과 태그를 찾고 HTML 속성은 제외한다", () => {
  const memo: MemoDoc = {
    id: 1, title: "회의", folder: "work", tags: ["DayFlow"], starred: false,
    pinned: false, updated: "", word: 0, excerpt: "회의 시작",
    body: `<p class="secret">${"기록".repeat(100)}다음 일정</p>`,
  };
  assert.ok(matchesMemo("다음 일정", memo));
  assert.ok(matchesMemo("dayflow", memo));
  assert.equal(matchesMemo("secret", memo), false);
});

test("검색은 거래의 메모, 금액, 일정 장소를 포함하고 화면에 없는 결제수단은 뺀다", () => {
  const txn: Txn = {
    id: 1, label: "커피", amount: -3200, date: "2026-12-16", type: "out", pay: "카드", memo: "회의비",
  };
  for (const q of ["회의비", "3200"]) assert.ok(matchesTransaction(q, txn));
  assert.equal(matchesTransaction("카드", txn), false);
  assert.ok(matchesEvent("회의실", { id: "1", title: "회의", place: "회의실 A", date: txn.date }));
});

test("통합 검색에서 거래 상대 이름 일부를 대소문자 구분 없이 찾는다", () => {
  const txn: Txn = { id: 1, label: "이체", date: "2026-12-16", amount: -3200, type: "out" };
  const transfer = { ...txn, counterparty: "Sample 상점" };
  assert.ok(matchesTransaction("sample", transfer));
  assert.equal(matchesTransaction("sample", txn), false);
  assert.equal(transactionSummary(transfer), "2026-12-16 · −₩3,200 · Sample 상점");
});

test("검색 결과가 많아도 표시할 행만 만들고 더 보기로 끝까지 접근한다", () => {
  const items = Array.from({ length: 2500 }, (_, i) => i);
  let renders = 0;
  const first = searchGroup(items, 5, (i) => { renders++; return i; });
  assert.equal(first.total, 2500);
  assert.equal(renders, 5);
  assert.deepEqual(first.hits, [0, 1, 2, 3, 4]);
  assert.equal(searchGroup(items, 2500, String).hits.at(-1), "2499");
});

test("PC와 모바일에서 표시된 금액 기호와 일정 날짜·시간을 함께 검색한다", () => {
  const txn: Txn = { id: 1, label: "간식", date: "2026-12-16", amount: -3200, type: "out", cat: "식비" };
  for (const q of ["3,200", "−₩3,200 · 식비", "₩3,200", "2026-12-16 · −₩3,200"]) assert.ok(matchesTransaction(q, txn));
  assert.equal(matchesTransaction("+₩3,200", txn), false);
  const event = { id: "1", title: "회의", date: txn.date, startTime: "09:30" };
  assert.ok(matchesEvent("2026-12-16 09:30", event));
  assert.ok(matchesEvent("2026-12-16 · 종일", { ...event, allDay: true }));
});

test("이름이 같은 것, 이름에 든 것, 다른 곳에서 찾은 것 순서로 두고 같은 순위는 순서를 지킨다", () => {
  const names = ["이마트", "주말 장보기", "코스트코", "장보기", "장보기 목록"];
  assert.deepEqual(byName("장보기", names, (name) => name), ["장보기", "주말 장보기", "장보기 목록", "이마트", "코스트코"]);
});

test("보이지 않는 곳에서 찾았을 때만 어디서 찾았는지 적는다", () => {
  const txn: Txn = { id: 1, label: "이마트", date: "2026-12-16", amount: -3200, type: "out", memo: "주말 장보기" };
  assert.equal(transactionReason("장보기", txn), "메모: 주말 장보기");
  assert.equal(transactionReason("이마트", txn), "");
  assert.equal(transactionReason("3200", txn), "");
  const long = `${"가".repeat(30)} 장보기 ${"나".repeat(30)}`;
  const emoji = `오늘은🍎가나다라마바사아 장보기 ${"나".repeat(18)}🍎다`;
  assert.equal(transactionReason("장보기", { ...txn, memo: emoji }), `메모: …🍎가나다라마바사아 장보기 ${"나".repeat(18)}…`);
  assert.match(transactionReason("장보기", { ...txn, memo: long }), /^메모: …가+ 장보기 나+…$/);

  const event = { id: "1", title: "회의", date: txn.date, cat: "업무", memo: "자료 준비" };
  assert.equal(eventReason("자료", event), "메모: 자료 준비");
  assert.equal(eventReason("업무", event), "분류: 업무");
  assert.equal(eventReason("회의", event), "");

  const memo: MemoDoc = {
    id: 1, title: "회의", folder: "work", tags: ["dayflow"], starred: false, pinned: false, updated: "", word: 0,
    body: `<p>${"기록 ".repeat(40)}다음 일정</p>`,
  };
  assert.match(memoLine("다음 일정", memo), /^….*다음 일정$/);
  assert.match(memoLine("dayflow", memo), /^#dayflow · 기록/);
  assert.match(memoLine("회의", memo), /^기록/);
  assert.equal(stickyLine("우유", { title: "", text: "살 것\n빵\n우유" }), "빵 우유");
  assert.equal(stickyLine("살 것", { title: "", text: "살 것\n빵" }), "");
});

test("분류 묶음은 이름이 가장 잘 맞는 것부터 두고 줄 번호를 화면 순서대로 매긴다", () => {
  const groups = withStart(byRank([
    { type: "page", rank: -1, hits: ["거래"] },
    { type: "txn", rank: 2, hits: ["이마트", "코스트코"] },
    { type: "memo", rank: 1, hits: ["장보기 목록"] },
    { type: "todo", rank: 0, hits: ["장보기"] },
    { type: "sub", rank: 1, hits: ["장보기 배송"] },
  ]));
  assert.deepEqual(groups.map(({ type, start }) => [type, start]), [["page", 0], ["todo", 1], ["memo", 2], ["sub", 3], ["txn", 4]]);
  const flat = groups.flatMap(({ hits }) => hits);
  for (const { hits, start } of groups) hits.forEach((hit, i) => assert.equal(flat[start + i], hit));
});

test("모바일 검색은 할 일 이름이 같으면 메모에서 찾은 거래보다 먼저 보이고 까닭을 적는다", () => {
  const mart: Txn = { id: 1, label: "이마트", date: "2026-12-16", amount: -3200, type: "out", cat: "식비", memo: "주말 장보기" };
  const groups = searchGroups("장보기", {
    txnHits: [mart], eventHits: [], memoHits: [], subHits: [], stickyHits: [],
    todoHits: [{ id: 9, text: "장보기", done: false }],
  }, {});
  assert.deepEqual(groups.map(({ label }) => label), ["할 일", "거래"]);
  assert.equal(groups[1].hits[0].sub, "메모: 주말 장보기 · 12.16 · 식비");
});
