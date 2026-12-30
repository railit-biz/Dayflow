import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import type { BillingSummary } from "@/lib/billing/cycle";
import { searchGroups, type SearchRecords } from "@/screens/mobile/sheets/search/searchGroups";
import { SearchResults, type SearchResultsProps } from "@/screens/mobile/sheets/search/SearchResults";
import { UpgradeContent } from "@/screens/mobile/sheets/upgrade/UpgradeContent";
import { upgradeView } from "@/screens/mobile/sheets/upgrade/upgradeView";
import type { Txn } from "@/types";

const noop = () => {};
const none: SearchRecords = { txnHits: [], eventHits: [], memoHits: [], subHits: [], stickyHits: [], todoHits: [] };
const txns = Array.from({ length: 7 }, (_, i): Txn => ({
  id: i + 1, date: `2026-12-0${i + 1}`, label: `스타벅스 ${i + 1}`, cat: "카페", amount: -4900, type: "out",
}));
const results = (props: Partial<SearchResultsProps>) =>
  render(h(SearchResults, { query: "", keyword: "", groups: [], onPick: noop, onMore: noop, ...props }));

test("검색 결과는 분류마다 5개씩 펼치고 빈 분류는 뺀다", () => {
  const records = { ...none, txnHits: txns, todoHits: [{ id: 9, text: "카페 예약", done: true }] };
  const first = searchGroups("카페", records, {});
  assert.deepEqual(first.map((g) => [g.label, g.total, g.hits.length]), [["할 일", 1, 1], ["거래", 7, 5]]);
  assert.equal(first[1].hits[0].sub, "12.1 · 카페");
  assert.equal(first[0].hits[0].sub, "끝냄");
  assert.equal(searchGroups("카페", records, { 거래: 10 })[1].hits.length, 7);
});

test("검색은 이름이 맞는 분류부터 보이고 메모에서 찾은 거래는 그 까닭을 적는다", () => {
  const mart = { ...txns[0], label: "이마트", cat: "식비", note: "주말 장보기" };
  const groups = searchGroups("장보기", { ...none, txnHits: [mart], todoHits: [{ id: 9, text: "장보기", done: false }] }, {});
  assert.deepEqual(groups.map((g) => g.label), ["할 일", "거래"]);
  assert.equal(groups[1].hits[0].sub, "12.1 · 식비 · 메모: 주말 장보기");
});

test("검색 전에는 바로 가기를, 결과가 없으면 적은 그대로의 낱말을 보인다", () => {
  const start = results({});
  assert.deepEqual(start.all("button").map((b) => b.name), ["거래 내역", "캘린더", "메모", "구독 관리"]);
  assert.equal(start.get("status").text, "");
  const empty = results({ query: "netflix", keyword: "Netflix" });
  assert.match(empty.get("status").text, /"Netflix" 결과가 없어요/);
  assert.equal(empty.all("button").length, 0);
});

test("검색 결과는 개수를 알리고 더 있을 때만 더 보기를 둔다", () => {
  const some = results({ query: "카페", keyword: "카페", groups: searchGroups("카페", { ...none, txnHits: txns }, {}) });
  assert.equal(some.get("status").text, "7개 찾았어요");
  assert.match(some.get("region", "거래").text, /7개 중 5개/);
  assert.equal(some.all("button", /스타벅스/).length, 5);
  assert.equal(some.all("button", "거래 더 보기").length, 1);
  const all = results({ query: "카페", keyword: "카페", groups: searchGroups("카페", { ...none, txnHits: txns }, { 거래: 10 }) });
  assert.equal(all.all("button", /더 보기/).length, 0);
  assert.match(all.get("region", "거래").text, /^거래 ?7개/);
});

const summary: BillingSummary = {
  status: "none", billing: null, cardLabel: null, currentPeriodEnd: null, nextChargeAt: null,
  amount: null, pending: false, cancelRequested: false, trialAvailable: false,
};
const upgrade = (input: Partial<Parameters<typeof upgradeView>[0]>) => {
  const view = upgradeView({ access: "free", summary: null, closed: false, billingError: false, ...input });
  return { view, shown: render(h(UpgradeContent, { view, plan: "year", onPlanChange: noop, busy: false })) };
};

test("결제 조건을 확인한 무료 계정만 요금을 고르고, 체험은 쓸 수 있을 때만 말한다", () => {
  const charge = upgrade({ summary });
  assert.equal(charge.shown.all("table", "무료와 Pro 비교").length, 1);
  assert.equal(charge.shown.all("radio").length, 2);
  assert.doesNotMatch(charge.shown.text, /체험/);
  assert.match(upgrade({ summary: { ...summary, trialAvailable: true } }).shown.text, /체험이 끝나면/);
});

test("확인 중·준비 중·로그인 전에는 비교표와 상태만 보이고, 실패는 다시 확인할 수 있다", () => {
  const states = [
    [{ access: "checking" }, /플랜을 확인하고 있어요/, null],
    [{ access: "unavailable" }, /로그인한 뒤/, null],
    [{}, /결제 정보를 확인하고 있어요/, null],
    [{ closed: true }, /결제 준비 중이에요/, null],
    [{ summary: { ...summary, pending: true } }, /결제 결과를 확인하고 있어요/, null],
    [{ access: "error" }, /플랜을 확인하지 못했어요/, "plan"],
    [{ billingError: true }, /결제 정보를 확인하지 못했어요/, "billing"],
  ] as const;
  for (const [input, text, retry] of states) {
    const { view, shown } = upgrade(input);
    assert.ok(view.kind === "status");
    assert.equal(view.retry, retry);
    assert.match(shown.get(retry ? "alert" : "status").text, text);
    assert.equal(shown.all("table").length, 1);
    assert.equal(shown.all("radio").length, 0);
  }
});

test("이미 Pro 면 이용 중이라는 안내만 보인다", () => {
  const { shown } = upgrade({ access: "pro" });
  assert.match(shown.get("status").text, /Pro 플랜을 이용 중이에요/);
  assert.equal(shown.all("table").length, 0);
});
