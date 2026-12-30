import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { AnnualReport } from "@/screens/txns/AnnualReport";
import { DeepAnalysisCard } from "@/screens/txns/DeepAnalysisCard";
import { LedgerErrorNotice, OverBudgetNotice, PaymentNotice } from "@/screens/txns/LedgerNotices";
import { SpendingCard } from "@/screens/txns/SpendingCard";
import { SpendingComparison } from "@/screens/txns/SpendingComparison";
import { createTransactionIndex } from "@/screens/txns/summary";
import { TrendCard } from "@/screens/txns/TrendCard";
import { TxnDetail } from "@/screens/txns/TxnDetail";
import { TxnFilters } from "@/screens/txns/TxnFilters";
import { TxnList } from "@/screens/txns/TxnList";
import { txnPage } from "@/screens/txns/txnRows";
import { TxnsSummary } from "@/screens/txns/TxnsSummary";
import { annualView } from "@/screens/txns/useAnnualReport";
import type { Txn } from "@/types";

const noop = () => {};
const lunch: Txn = { id: 1, date: "2026-12-23", time: "12:40", type: "out", label: "샐러디", cat: "식비", amount: -11_500, note: "점심", memo: "점심" };
const pay: Txn = { id: 2, date: "2026-12-23", type: "in", label: "월급", cat: "월급", amount: 3_000_000, counterparty: "회사" };

test("합계는 남은 돈부터 보인다", () => {
  const view = render(h(TxnsSummary, { period: "2026년 12월", income: 4_132_000, expense: 1_601_100, count: 30 }));
  assert.equal(view.get("region").name, "2026년 12월 합계");
  assert.match(view.text, /^남은 돈 ₩2,530,900 수입 \+₩4,132,000 지출 −₩1,601,100 건수 30건$/);
});

test("알림 줄은 해당할 때만 나타나고 관련 탭으로 잇는다", () => {
  assert.equal(render(h(OverBudgetNotice, { over: [] })).html, "");
  assert.equal(render(h(PaymentNotice, { count: 0 })).html, "");
  assert.equal(render(h(LedgerErrorNotice, { error: "", busy: false })).html, "");
  const over = render(h(OverBudgetNotice, { over: [{ category: "외식", excess: 12_600 }, { category: "카페", excess: 100 }], linked: true }));
  assert.match(over.get("status").text, /이번 달 예산 초과 · 외식 ₩12,600 · 카페 ₩100/);
  assert.equal(over.get("link", "예산 보기").attrs.href, "/dashboard/txns?tab=budget");
  assert.equal(render(h(OverBudgetNotice, { over: [{ category: "외식", excess: 1 }] })).all("link").length, 0);
  assert.equal(render(h(PaymentNotice, { count: 5 })).get("link").attrs.href, "/dashboard/txns?tab=auto#payment-suggestions");
  const error = render(h(LedgerErrorNotice, { error: "확인하지 못했어요.", busy: true, onRetry: noop }));
  assert.equal(error.all("alert").length, 1);
  assert.ok("disabled" in error.get("button", "다시 확인").attrs);
});

const list = (rows: Txn[], hasMonthTxns: boolean, page = 0) => render(h(TxnList, {
  period: "2026년 12월", view: txnPage(rows, page, 2), hasMonthTxns, today: "2026-12-23", yesterday: "2026-12-22",
  filters: h(TxnFilters, { type: "all", cat: "all", q: "샐", categories: ["식비"], onType: noop, onCat: noop, onQuery: noop, onClearQuery: noop }),
  onSelect: noop, onPage: noop, onReset: noop, onAdd: noop,
}));

test("거래 목록은 고른 줄과 거래 상대, 쪽 범위를 알린다", () => {
  const view = list([lunch, pay], true);
  assert.equal(view.get("table").name, "2026년 12월 거래 내역");
  assert.deepEqual(view.all("columnheader").map((cell) => cell.name), ["날짜", "내역", "분류", "금액"]);
  assert.equal(view.get("button", /^샐러디/).attrs["aria-pressed"], "false");
  assert.equal(view.get("button", /월급 ?입금자 회사/).attrs["aria-pressed"], "true");
  assert.match(view.get("navigation", "페이지").text, /1–2 \/ 2건/);
  assert.equal(view.all("button", /^(이전|다음)$/).length, 0);
});

test("쪽 이동 단추는 두 쪽부터 나오고 갈 수 없는 쪽은 꺼진다", () => {
  const rows = Array.from({ length: 13 }, (_, id) => ({ ...lunch, id }));
  const disabled = (page: number) => ["이전", "다음"].map((name) => "disabled" in list(rows, true, page).get("button", name).attrs);
  assert.deepEqual(disabled(0), [true, false]);
  assert.deepEqual(disabled(1), [false, true]);
});

test("결과가 없어도 필터는 남고, 빈 달과 검색 결과 없음을 구분한다", () => {
  const none = list([], true);
  assert.match(none.text, /조건에 맞는 거래가 없어요/);
  assert.equal(none.all("button", "검색 및 필터 초기화").length, 1);
  assert.equal(none.all("searchbox", "거래 검색").length, 1);
  assert.equal(none.all("button", "검색어 지우기").length, 1);
  const empty = list([], false);
  assert.match(empty.text, /2026년 12월에는 기록이 없어요/);
  assert.equal(empty.all("button", "거래 기록하기").length, 1);
});

test("거래 상세는 정해진 순서의 버튼과 저장 실패를 보인다", () => {
  const props = { today: "2026-12-24", savingMemo: false, onSaveMemo: async () => true, onDelete: async () => {} };
  const view = render(h(TxnDetail, { ...props, txn: lunch }));
  assert.equal(view.get("complementary").name, "선택한 거래");
  assert.equal(view.get("heading").name, "샐러디 점심");
  assert.match(view.text, /일시 2026\.12\.23 12:40 유형 지출 분류 식비/);
  assert.deepEqual(view.all("button").map((button) => button.name), ["수정", "복제", "삭제"]);
  assert.equal(view.description(view.field("메모")), "칸 밖을 누르면 저장돼요.");
  const failed = render(h(TxnDetail, { ...props, txn: pay, failedMemo: "새 메모" }));
  assert.equal(failed.field("메모").text, "새 메모");
  assert.match(failed.get("alert").text, /메모가 저장되지 않았어요/);
  assert.match(failed.text, /입금자 회사/);
  assert.match(render(h(TxnDetail, { ...props, txn: null })).text, /거래를 고르면 자세히 보여요/);
});

test("월별 추이는 열두 달을 글과 표로도 읽을 수 있다", () => {
  const index = createTransactionIndex([lunch, pay]);
  const view = render(h(TrendCard, { trend: index.trend("2026-12"), month: "2026-12" }));
  assert.equal(view.get("region").name, "월별 추이");
  assert.equal(view.all("listitem").length, 12);
  assert.match(view.all("listitem")[11].text, /2026년 12월 수입 ₩3,000,000, 지출 ₩11,500/);
  assert.equal(view.all("rowheader").length, 12);
  assert.match(view.text, /2026년 1월 – 2026년 12월 · 단위 만원/);
  assert.equal(render(h(TrendCard, { trend: index.trend("2020-01"), month: "2020-01" })).all("listitem").length, 12);
});

test("분류별 지출은 비율과 금액을, 없으면 빈 안내를 보인다", () => {
  const index = createTransactionIndex([lunch]);
  assert.match(render(h(SpendingCard, { ...index.spending("2026-12"), period: "2026년 12월" })).text, /총 ₩11,500 식비 ?100\.0%₩11,500/);
  assert.match(render(h(SpendingCard, { ...index.spending("2026-11"), period: "2026년 11월" })).text, /이 달에는 지출이 없어요/);
});

test("Pro 분석은 안내 카드 또는 비교표와 연간 표로 보인다", () => {
  const offer = render(h(DeepAnalysisCard, { offer: "월 ₩3,900" }));
  assert.equal(offer.get("link", "Pro 살펴보기").attrs.href, "/dashboard/settings?tab=account");
  assert.match(offer.text, /월 ₩3,900$/);
  const comparison = [{ cat: "카페", previous: 100, current: 300, delta: 200 }];
  const compare = render(h(SpendingComparison, { comparison, potential: 200, base: "지난달" }));
  assert.match(compare.text, /절약 가능액 ₩200/);
  assert.match(compare.get("table", /^지난달과 비교/).text, /카페 ₩100 ₩300 \+₩200/);
  assert.match(render(h(SpendingComparison, { comparison: [], potential: 0, base: "지난달" })).text, /비교할 지출 기록이 부족해요/);
  const annual = render(h(AnnualReport, { report: annualView([lunch, pay], 2026, "2026-12-23"), onPrevious: noop, onNext: noop }));
  assert.match(annual.text, /2026년 수지 ₩2,988,500/);
  assert.equal(annual.all("rowheader").length, 12);
  assert.ok("disabled" in annual.get("button", "다음 해").attrs);
});
