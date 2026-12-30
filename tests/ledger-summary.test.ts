import assert from "node:assert/strict";
import test from "node:test";
import { chartCategories, monthDate, monthSummary, spendingChange } from "@/screens/mobile/tabs/ledgerSummary";
import type { Txn } from "@/types";

test("차트와 범례가 같은 다섯 항목으로 전체 지출을 반영한다", () => {
  const rows = ["기타", "식비", "교통", "주거", "쇼핑", "여가", "건강"]
    .map((cat, i) => ({ cat, amount: 7 - i }));
  const chart = chartCategories(rows);
  assert.equal(chart.length, 5);
  assert.equal(chart.reduce((total, row) => total + row.amount, 0), 28);
  assert.deepEqual(chart.filter((row) => row.cat === "기타"), [{ cat: "기타", amount: 10 }]);
});

test("지난달 같은 날까지 비교하고 미래 거래는 제외한다", () => {
  const rows = ["2025-12-02", "2025-12-03", "2026-01-01", "2026-01-02", "2026-01-03"]
    .map((date) => ({ date, id: date, label: "커피", type: "out" as const, amount: -500 }));
  assert.equal(spendingChange(rows, new Date(2026, 0, 2)), 100);
  assert.equal(spendingChange(rows, new Date(2026, 0, 1)), null);
});

const now = new Date(2026, 11, 16);
const txn = (date: string, amount: number, type: Txn["type"] = "out"): Txn =>
  ({ id: `${date}${amount}`, date, type, amount, label: "기록" });

test("이번 달 요약은 합계·건수와 지난달 이맘때 비교를 만든다", () => {
  const rows = [txn("2026-12-10", 1_000_000, "in"), txn("2026-12-16", -11_500), txn("2026-11-16", -10_000), txn("2026-11-17", -9_000)];
  assert.deepEqual(monthSummary(rows, now, "2026-12"), {
    current: true, month: "12월", label: "2026년 12월", income: 1_000_000, expense: 11_500, inCount: 1, outCount: 1,
    change: "지난달 이맘때보다 지출 15% 많아요",
  });
  assert.equal(monthSummary([txn("2026-12-01", -500)], now, "2026-12").change, null);
  assert.equal(monthSummary([txn("2026-12-01", -500), txn("2026-11-01", -500)], now, "2026-12").change,
    "지난달 이맘때와 지출이 같아요");
});

test("다른 달은 앞 달 전체와 견주고 오지 않은 달은 견주지 않는다", () => {
  const rows = [txn("2026-12-01", -500), txn("2026-11-16", -10_000), txn("2026-11-30", -5_000), txn("2026-10-31", -30_000)];
  const november = monthSummary(rows, now, "2026-11");
  assert.deepEqual([november.current, november.label, november.expense, november.outCount], [false, "2026년 11월", 15_000, 2]);
  assert.equal(november.change, "10월보다 지출 50% 적어요");
  assert.equal(monthSummary(rows, now, "2026-10").change, null);
  assert.equal(monthSummary(rows, now, "2027-01").change, null);
  assert.equal(monthSummary([txn("2026-01-02", -500), txn("2025-12-31", -500)], now, "2026-01").change, "12월과 지출이 같아요");
});

test("고른 달이 이번 달이면 오늘을, 아니면 그 달 1일을 기준으로 삼는다", () => {
  assert.equal(monthDate("2026-12", now), now);
  assert.deepEqual(monthDate("2026-02", now), new Date(2026, 1, 1));
});
