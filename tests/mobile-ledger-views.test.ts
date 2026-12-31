import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { computeHomeBudget } from "@/lib/home-budget";
import { monthlyReport } from "@/lib/monthly-report";
import { reportText } from "@/screens/txns/reportText";
import { annualView } from "@/screens/txns/useAnnualReport";
import { groupLedgerHistory, ledgerFilterCounts } from "@/screens/mobile/tabs/ledgerHistory";
import { monthCategories, monthDate, monthSummary, monthTrend } from "@/screens/mobile/tabs/ledgerSummary";
import { CandidateNotice } from "@/screens/mobile/tabs/ledger/AnalysisView";
import { CategoryCard } from "@/screens/mobile/tabs/ledger/CategoryCard";
import { DeepAnalysis, ProTeaser } from "@/screens/mobile/tabs/ledger/DeepAnalysis";
import { HistoryList } from "@/screens/mobile/tabs/ledger/HistoryList";
import { historyDays, historySub } from "@/screens/mobile/tabs/ledger/historyRows";
import { ReportCard } from "@/screens/mobile/tabs/ledger/ReportCard";
import { SummaryCard } from "@/screens/mobile/tabs/ledger/SummaryCard";
import { TrendCard } from "@/screens/mobile/tabs/ledger/TrendCard";
import { ownHistoryState } from "@/screens/mobile/tabs/ledger/useLedgerView";
import type { Txn } from "@/types";

const noop = () => {};
const now = new Date(2026, 11, 23);
const TODAY = "2026-12-23";
const txn = (id: number, patch: Partial<Txn> = {}): Txn =>
  ({ id, date: TODAY, time: "12:40", label: "샐러디", cat: "식비", amount: -11_500, type: "out", ...patch });
const rows = [
  txn(1), txn(2, { date: "2026-12-10", label: "월급", cat: "월급", amount: 1_000_000, type: "in" }),
  txn(3, { date: "2026-11-05", label: "교통", cat: "교통", amount: -10_000 }),
];

test("이번 달 요약은 합계·건수와 지난달 비교를 만든다", () => {
  const summary = monthSummary(rows, now);
  assert.deepEqual(summary, {
    current: true, month: "12월", label: "2026년 12월", income: 1_000_000, expense: 11_500, inCount: 1, outCount: 1,
    change: "지난달 이맘때보다 지출 15% 많아요",
  });
  assert.equal(monthSummary([rows[0]], now).change, null);
  assert.equal(monthSummary([rows[0], txn(4, { date: "2026-11-01" })], now).change, "지난달 이맘때와 지출이 같아요");
});

test("다른 달을 고르면 그 달을 앞 달 전체와 견주고 오지 않은 달은 견주지 않는다", () => {
  const history = [...rows, txn(5, { date: "2026-11-30", amount: -5_000 }), txn(6, { date: "2026-10-31", amount: -30_000 })];
  const november = monthSummary(history, now, "2026-11");
  assert.deepEqual([november.current, november.label, november.expense, november.outCount], [false, "2026년 11월", 15_000, 2]);
  assert.equal(november.change, "10월보다 지출 50% 적어요");
  assert.equal(monthSummary(history, now, "2026-10").change, null);
  assert.equal(monthSummary(history, now, "2027-01").change, null);
  assert.equal(monthSummary([txn(1, { date: "2026-01-02" }), txn(2, { date: "2025-12-02" })], now, "2026-01").change, "12월과 지출이 같아요");

  const card = render(h(SummaryCard, { budget: computeHomeBudget(history, [], now), summary: november, onAddIncome: noop }));
  assert.equal(card.get("region").name, "2026년 11월 · 지출");
  assert.doesNotMatch(card.text, /D-|수입 기록하기/);
  assert.equal(monthTrend(history, monthDate("2026-11", now)).at(-1)?.label, "11월");
});

test("요약 카드는 급여 기록이 없으면 지출과 수입 기록하기를 보인다", () => {
  const view = (txns: Txn[]) => render(h(SummaryCard, {
    budget: computeHomeBudget(txns, [], now), summary: monthSummary(txns, now), onAddIncome: noop,
  }));
  const normal = view(rows);
  assert.equal(normal.get("region").name, "2026년 12월 · 남은 예산");
  assert.equal(normal.get("heading").text, "남은 예산");
  assert.match(normal.text, /D-18.*₩988,500.*수입 1건 \+₩1,000,000 지출 1건 −₩11,500/);
  const noIncome = view([rows[0]]);
  assert.equal(noIncome.get("region").name, "2026년 12월 · 지출");
  assert.match(noIncome.text, /^지출.*−₩11,500.*지출 1건 −₩11,500/);
  noIncome.get("button", "수입 기록하기");
  assert.doesNotMatch(view([]).text, /D-/);
});

test("거래 아래 한 줄에 시각·분류·상대방을 적는다", () => {
  assert.equal(historySub(txn(1, { counterparty: "김하늘" })), "12:40 · 식비 · 받는 분 김하늘");
  assert.equal(historySub(txn(1, { time: undefined, type: "in", counterparty: "회사" })), "식비 · 입금자 회사");
});

const list = (txns: Txn[], patch: Partial<ComponentProps<typeof HistoryList>> = {}) => render(h(HistoryList, {
  scope: "all", month: "2026-12", earlierMonth: null, counts: ledgerFilterCounts(txns), days: historyDays(groupLedgerHistory(txns, "all"), TODAY),
  hasMore: false, hasTxns: txns.length > 0, status: "success",
  onScope: noop, onMore: noop, onImport: noop, onMonth: noop, onAdd: noop, onOpenTxn: noop, onDeleteTxn: async () => {}, ...patch,
}));

test("내역은 날짜로 묶고 행마다 수정·삭제를 둔다", () => {
  const view = list(rows, { hasMore: true });
  view.get("region", "내역");
  assert.deepEqual(view.all("heading").map((item) => item.name), ["내역", "12월 23일 오늘 · 수", "12월 10일 목", "11월 5일 목"]);
  assert.match(view.get("button", /^샐러디.*식비/).text, /12:40 · 식비.*−₩11,500/);
  view.get("button", "샐러디 −₩11,500 수정");
  view.get("button", "샐러디 −₩11,500 삭제");
  assert.equal(view.get("button", "전체 3").attrs["aria-pressed"], "true");
  assert.equal(view.get("button", "미분류 0").attrs["aria-pressed"], "false");
  view.get("button", "지난 기록 더 보기");
  view.get("button", "거래 가져오기");
  // 이 달을 다 본 뒤에만 앞선 달로 이어 준다.
  assert.equal(list(rows, { hasMore: true, earlierMonth: "2026-11" }).all("button", /내역 보기/).length, 0);
  list(rows, { earlierMonth: "2026-11" }).get("button", "2026년 11월 내역 보기");
});

test("내역이 비면 불러오는 중·실패·기록 없음·조건 없음을 구분한다", () => {
  assert.equal(list([], { status: "loading" }).get("status").text, "거래를 불러오고 있어요…");
  assert.equal(list([], { status: "error" }).get("alert").text, "거래를 불러오지 못했어요");
  list([]).get("button", "기록하기");
  const filtered = list([], { hasTxns: true });
  assert.match(filtered.text, /12월에 기록한 거래가 없어요/);
  assert.match(list([], { hasTxns: true, scope: "in" }).text, /해당 조건의 거래가 없어요/);
  assert.equal(filtered.all("button", "기록하기").length, 0);
});

test("소비 리포트는 이번 달 기록이 없어도 이름을 지킨다", () => {
  const report = monthlyReport(rows, "2026-12", now);
  assert.ok(report);
  const view = render(h(ReportCard, { summary: monthSummary(rows, now), report: reportText(report, "2026-12", "2026-12") }));
  const region = view.get("region", "12월 소비 리포트");
  assert.match(region.text, /12월 지출 1건 −₩11,500 지난달 같은 기간보다 ₩1,500 더 썼어요/);
  assert.match(region.text, /무지출.*구독 지출 비중.*월말 예상 수지.*1~23일 기록 기준/);
  assert.match(view.html, /기간보다 <b>₩1,500 더 썼어요\.<\/b>/);
  const first = monthlyReport([rows[0]], "2026-12", now);
  assert.ok(first);
  const alone = render(h(ReportCard, { summary: monthSummary([rows[0]], now), report: reportText(first, "2026-12", "2026-12") }));
  assert.match(alone.text, /아직 비교할 지난달 기록이 없어요.*월말 예상 수지 ?수입 기록 전/);
  assert.doesNotMatch(alone.html, /<b>/);
  const empty = render(h(ReportCard, { summary: monthSummary([], now), report: null }));
  assert.match(empty.get("region", "12월 소비 리포트").text, /지출 0건 ₩0 .*기록하면/);
});

test("분류별 지출은 비율과 금액을, 없으면 안내를 보인다", () => {
  const view = render(h(CategoryCard, monthCategories([txn(1, { amount: -300 }), txn(2, { cat: "카페", amount: -100 })], now)));
  assert.match(view.text, /합계 ₩400.*식비 75%.*₩300.*카페 25%.*₩100/);
  assert.match(render(h(CategoryCard, monthCategories([], now))).text, /지출 내역이 없어요/);
});

test("월별 흐름은 이번 달을 끝에 두고 문장 하나로 읽힌다", () => {
  const trend = monthTrend(rows, now);
  assert.equal(trend.length, 11);
  assert.deepEqual(trend.at(-1), { label: "12월", current: true, incomeHeight: 100, expenseHeight: 1 });
  assert.ok(monthTrend([], now).every((item) => item.incomeHeight === 0 && item.expenseHeight === 0));
  const view = render(h(TrendCard, { trend, summary: monthSummary(rows, now) }));
  view.get("img", "2월부터 12월까지 월별 수입과 지출 막대. 12월 수입 ₩1,000,000, 지출 ₩11,500");
});

test("정기결제 후보 알림은 후보가 있을 때만 후보 목록으로 잇는다", () => {
  const link = render(h(CandidateNotice, { count: 5 })).get("link", "정기결제 후보 확인하기");
  assert.equal(link.attrs.href, "/dashboard/txns?tab=auto#payment-suggestions");
  assert.equal(render(h(CandidateNotice, { count: 0 })).html, "");
});

test("무료는 Pro 안내로 잇고, Pro 는 그 자리에서 표를 펼친다", () => {
  assert.equal(render(h(ProTeaser, { onUpgrade: noop })).all("button", /Pro/).length, 2);
  assert.equal(render(h(ProTeaser, {})).all("link")[0].attrs.href, "/dashboard/settings?tab=account");
  const props = {
    comparison: [{ cat: "카페", previous: 100, current: 300, delta: 200 }], potential: 200, base: "지난달 같은 기간",
    annual: annualView(rows, 2026, TODAY), onPreviousYear: noop, onNextYear: noop,
  };
  const closed = render(h(DeepAnalysis, props));
  assert.deepEqual(closed.all("button").map((item) => item.attrs["aria-expanded"]), ["false", "false"]);
  assert.equal(closed.all("table").length, 0);
  const open = render(h(DeepAnalysis, { ...props, initialOpen: true }));
  assert.match(open.get("table", /^지난달 같은 기간과 비교/).text, /카페 ₩100 ₩300 \+₩200/);
  assert.match(open.text, /절약 가능액 ₩200.*2026년 수지 ₩978,500/);
  assert.equal(open.get("table", "2026년 월별 수입과 지출").text.match(/\d+월/g)?.length, 12);
  assert.ok("disabled" in open.get("button", "다음 해").attrs);
  assert.match(render(h(DeepAnalysis, { ...props, comparison: [], initialOpen: true })).text, /비교할 지출 기록이 부족해요/);
});

test("보기를 바꿀 때 Next 의 표시는 빼고 우리 방문 기록 표시만 넘긴다", () => {
  assert.deepEqual(ownHistoryState({ __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: {}, dayflowMobileVisit: true }), { dayflowMobileVisit: true });
  assert.deepEqual(ownHistoryState(null), {});
});
