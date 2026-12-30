import "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { deepAnalysisView } from "@/screens/txns/useDeepAnalysis";
import { annualView } from "@/screens/txns/useAnnualReport";
import { paymentCandidates } from "@/screens/txns/usePaymentCandidates";
import { formatDigits, listState, moneyDigits, parseGoal, ruleFormError } from "@/screens/txns/ledgerForm";
import { reportText, type MonthlyReportData } from "@/screens/txns/reportText";
import { barLabel, tickLabel, TREND_BAR_MAX, trendScale } from "@/screens/txns/trendScale";
import { txnPage, txnTableRows } from "@/screens/txns/txnRows";
import { parseTxnTab, TXN_TABS, txnTabHref } from "@/screens/txns/txnTabs";
import { budgetRows, overBudgets, repeatRows, type LedgerRule } from "@/lib/ledger-rules";
import { goalRows, type SavingsGoal } from "@/lib/savings";
import type { Txn } from "@/types";

const budget = (category: string, amount: number): LedgerRule =>
  ({ id: category, kind: "budget", category, label: category, amount, billing_day: 1, next_month: "2026-12-01" });
const txn = (id: number, date = "2026-12-23"): Txn => ({ id, date, type: "out", label: `거래${id}`, cat: "식비", amount: -1000 });

test("예산은 상태와 초과 금액을 계산하고, 딱 맞게 쓴 예산과 멈춘 예산은 초과로 알리지 않는다", () => {
  const rules = [budget("외식", 80_000), budget("쇼핑", 200_000), budget("식비", 1000), budget("카페", 100)];
  const spent = new Map([["외식", 92_600], ["쇼핑", 170_000], ["식비", 1000], ["카페", 900]]);
  const free = budgetRows(rules, spent, false);
  assert.deepEqual(free.map((row) => row.usage.status), ["over", "near", "over", "over"]);
  assert.deepEqual(free.map((row) => row.stopped), [false, false, false, true]);
  assert.deepEqual(overBudgets(free), [{ category: "외식", excess: 12_600 }]);
  assert.deepEqual(overBudgets(budgetRows(rules, spent, true)).map((item) => item.category), ["외식", "카페"]);
});

test("반복 거래만 골라 다음 기록일을 말일로 맞춘다", () => {
  const rent: LedgerRule = { id: "r", kind: "out", category: "주거", label: "월세", amount: 1, billing_day: 31, next_month: "2027-02-01" };
  assert.deepEqual(repeatRows([budget("식비", 1), rent], false), [{ rule: rent, nextDate: "2027-02-28", stopped: false }]);
});

test("저축 목표는 진행 중·달성·기한 지남과 보관을 구분한다", () => {
  const goal = (id: string, saved: number, deadline: string): SavingsGoal => ({ id, name: id, target: 1000, saved, deadline });
  const goals = [goal("a", 200, "2027-01-31"), goal("b", 1000, "2026-01-01"), goal("c", 10, "2026-12-01")];
  const rows = goalRows(goals, "2026-12-23", false);
  assert.deepEqual(rows.map((row) => row.state), ["saving", "done", "overdue"]);
  assert.deepEqual(rows.map((row) => row.stored), [false, true, true]);
  assert.equal(rows[0].monthly, 400);
  assert.ok(goalRows(goals, "2026-12-23", true).every((row) => !row.stored));
});

test("폼 값은 숫자만 받고 틀린 칸을 알려 준다", () => {
  assert.equal(moneyDigits("1,234원5", 4), "1234");
  assert.equal(formatDigits("1234567"), "1,234,567");
  assert.equal(formatDigits(""), "");
  assert.equal(ruleFormError("0", "월세", true)?.field, "amount");
  assert.equal(ruleFormError("1000000000000", "월세", true)?.field, "amount");
  assert.equal(ruleFormError("100", "  ", true)?.field, "label");
  assert.equal(ruleFormError("100", "", false), null);
  assert.deepEqual(parseGoal({ name: " 여행 ", target: "100", saved: "", deadline: "2027-01-01" }),
    { values: { name: "여행", target: 100, saved: 0, deadline: "2027-01-01" } });
  assert.ok("error" in parseGoal({ name: "여행", target: "0", saved: "", deadline: "2027-01-01" }));
});

test("불러오지 못한 목록을 빈 목록이라고 하지 않는다", () => {
  assert.equal(listState(0, true, ""), "loading");
  assert.equal(listState(0, false, "오류"), "failed");
  assert.equal(listState(0, false, ""), "empty");
  assert.equal(listState(2, true, "오류"), "ready");
});

test("30건은 12·12·6건으로 나뉘고 고른 거래가 없는 쪽은 첫 거래를 고른다", () => {
  const rows = Array.from({ length: 30 }, (_, index) => txn(index + 1));
  const pages = [0, 1, 2].map((page) => txnPage(rows, page, 2));
  assert.deepEqual(pages.map((page) => page.items.length), [12, 12, 6]);
  assert.deepEqual(pages.map((page) => page.active?.id), [2, 13, 25]);
  assert.equal(pages[0].range, "1–12 / 30건");
  assert.deepEqual([pages[0].hasPrevious, pages[2].hasNext], [false, false]);
  assert.equal(txnPage(rows, 9, null).page, 2);
  assert.equal(txnPage([], 0, null).active, null);
});

test("표의 날짜는 그날 첫 줄에만 보인다", () => {
  const rows = txnTableRows([txn(1), txn(2), txn(3, "2026-12-22"), txn(4, "2026-12-21")], "2026-12-23", "2026-12-22");
  assert.deepEqual(rows.map((row) => row.firstOfDay), [true, false, true, true]);
  assert.deepEqual(rows.map((row) => row.dateLabel), ["오늘 12.23", "오늘 12.23", "어제 12.22", "12.21 월"]);
});

test("모르는 탭 주소는 내역으로 본다", () => {
  assert.equal(parseTxnTab(null), "list");
  assert.equal(parseTxnTab("없음"), "list");
  for (const tab of TXN_TABS) assert.equal(parseTxnTab(new URL(txnTabHref(tab.value), "https://x.test").searchParams.get("tab")), tab.value);
});

test("추이 눈금은 큰 금액과 작은 금액, 0에서도 깨지지 않는다", () => {
  const { ticks, height } = trendScale(4_132_000);
  assert.deepEqual(ticks.map(tickLabel), ["0", "200", "400"]);
  assert.equal(height(4_132_000), TREND_BAR_MAX);
  assert.equal(height(0), 0);
  assert.deepEqual(trendScale(1_250_000_000).ticks.map(tickLabel), ["0", "50,000", "100,000"]);
  // 적은 금액만 있으면 꼭대기를 2만 원에 두어 막대가 천장까지 차지 않는다.
  const small = trendScale(9000);
  assert.deepEqual(small.ticks.map(tickLabel), ["0", "1", "2"]);
  assert.equal(small.height(20_000), TREND_BAR_MAX);
  assert.ok(small.height(9000) < TREND_BAR_MAX / 2);
  assert.deepEqual(trendScale(80_000).ticks.map(tickLabel), ["0", "2.5", "5", "7.5"]);
  assert.deepEqual(trendScale(0).ticks, [0]);
  assert.equal(trendScale(0).height(0), 0);
  for (const max of [1, 3, 999, 10_000, 99_999, 7_300_000]) {
    const scale = trendScale(max).ticks;
    assert.ok(scale.length >= 2 && scale.length <= 5 && scale[scale.length - 1] <= Math.max(max, 20_000), `${max}: ${scale}`);
  }
  assert.equal(barLabel(4_132_000), "413");
  assert.equal(barLabel(9000), "0.9");
  assert.equal(barLabel(99_999), "10");
  assert.equal(barLabel(104_000), "10");
  assert.equal(barLabel(400), "");
  assert.equal(barLabel(0), "");
});

const report: MonthlyReportData = {
  comparison: [], potential: 0, income: 3_000_000, expense: 1, elapsed: 23, noSpend: 2, increase: { cat: "식비", amount: 93_700 },
  delta: 170_100, subscriptionPct: 3, projectedNet: 1_973_996, partial: true,
};

test("소비 리포트 문장은 이번 달과 지난 달, 비교 기록이 없는 달을 구분한다", () => {
  const now = reportText(report, "2026-12", "2026-12");
  assert.equal(now.headline, "지난달 같은 기간보다 ₩170,100 더 썼어요.");
  assert.deepEqual([now.lead, now.strong], ["지난달 같은 기간보다", "₩170,100 더 썼어요."]);
  assert.equal(now.detail, "식비 분류가 가장 많이 늘었어요 (+₩93,700).");
  assert.equal(now.metrics[2].label, "월말 예상 수지");
  assert.match(now.note ?? "", /^1~23일 기록 기준/);
  const past = reportText({ ...report, delta: null, increase: null, partial: false }, "2026-11", "2026-12");
  assert.equal(past.headline, "비교할 지난달 기록이 없어요.");
  assert.equal(past.strong, null);
  assert.equal(past.detail, null);
  assert.equal(past.metrics[2].label, "월 수지");
  assert.equal(past.note, null);
  assert.equal(reportText({ ...report, delta: 0 }, "2026-11", "2026-12").headline, "지난달과 지출이 같아요.");
  const first = reportText({ ...report, delta: null, increase: null }, "2026-12", "2026-12");
  assert.equal(first.headline, "아직 비교할 지난달 기록이 없어요.");
  assert.equal(first.detail, "기록이 쌓이면 얼마나 달라졌는지 보여 드려요.");
});

test("수입을 아직 적지 않은 진행 중인 달에는 예상 수지를 계산해 보이지 않는다", () => {
  const now = reportText({ ...report, income: 0, projectedNet: -12_130 }, "2026-12", "2026-12");
  assert.deepEqual(now.metrics[2], { label: "월말 예상 수지", value: "수입 기록 전" });
  assert.equal(now.note, "1~23일 기록 기준이에요.");
  const past = reportText({ ...report, income: 0, projectedNet: -9000, partial: false }, "2026-11", "2026-12");
  assert.deepEqual(past.metrics[2], { label: "월 수지", value: "−₩9,000" });
});

test("연간 분석은 올해를 이번 달까지만 보이고 다음 해로 넘어가지 않는다", () => {
  const rows = [txn(1, "2026-12-01"), txn(2, "2025-03-01")];
  const current = annualView(rows, 2026, "2026-12-23");
  assert.equal(annualView(rows, 2026, "2026-02-01").months.length, 2);
  assert.equal(current.net, -1000);
  assert.equal(current.canNext, false);
  const last = annualView(rows, 2025, "2026-02-01");
  assert.equal(last.months.length, 12);
  assert.equal(last.months[2].expense, 1000);
  assert.equal(last.canNext, true);
});

test("정기결제 후보에 구독 분류와 다음 예상일을 붙인다", () => {
  const rows = ["2026-10-05", "2026-11-05", "2026-12-05"].map((date, id): Txn =>
    ({ id, date, type: "out", label: "넷플릭스", cat: "구독", amount: -17_000 }));
  const [item] = paymentCandidates(rows, "2026-12-23", [], []);
  assert.equal(item.subCategory, "엔터테인먼트");
  assert.equal(item.nextDate, "2027-01-05");
});

test("플랜을 확인하지 못했으면 분석도 안내도 보이지 않는다", () => {
  assert.equal(deepAnalysisView(true, "pro"), "pro");
  assert.equal(deepAnalysisView(false, "free"), "free");
  assert.equal(deepAnalysisView(false, "unavailable"), "free");
  assert.equal(deepAnalysisView(false, "checking"), "hidden");
  assert.equal(deepAnalysisView(false, "error"), "hidden");
});
