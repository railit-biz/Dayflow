import { categoryShare, currentMonthSummary, monthlyTotals } from "@/data/transactions";
import { MONTHS, toLocalYm, toLocalYmd } from "@/lib/date";
import type { Txn } from "@/types";

export function spendingChange(txns: readonly Txn[], now: Date) {
  const today = toLocalYmd(now);
  const month = toLocalYm(now);
  const previous = toLocalYm(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const cutoff = previous + today.slice(7);
  let currentOut = 0;
  let previousOut = 0;
  for (const t of txns) {
    if (t.type !== "out") continue;
    if (t.date.startsWith(month) && t.date <= today) currentOut += Math.abs(t.amount);
    if (t.date.startsWith(previous) && t.date <= cutoff) previousOut += Math.abs(t.amount);
  }
  return previousOut ? Math.round(((currentOut - previousOut) / previousOut) * 100) : null;
}

export function chartCategories(sorted: { cat: string; amount: number }[]) {
  if (sorted.length <= 5) return sorted;
  const top = sorted.filter((row) => row.cat !== "기타").slice(0, 4);
  const amount = sorted.reduce((sum, row) => top.includes(row) ? sum : sum + row.amount, 0);
  return [...top, { cat: "기타", amount }];
}

/** 이번 달 수입·지출 합계와 건수, 지난달 이맘때와 비교한 한 줄. */
export function monthSummary(txns: readonly Txn[], now: Date) {
  const { key, income, expense } = currentMonthSummary(txns, now);
  const month = MONTHS[now.getMonth()];
  let inCount = 0;
  let outCount = 0;
  for (const txn of txns) {
    if (!txn.date.startsWith(key)) continue;
    if (txn.type === "in") inCount++;
    else outCount++;
  }
  const change = spendingChange(txns, now);
  return {
    month, label: `${now.getFullYear()}년 ${month}`,
    income, expense, inCount, outCount,
    change: change === null ? null : change === 0 ? "지난달 이맘때와 지출이 같아요" :
      `지난달 이맘때보다 지출 ${Math.abs(change)}% ${change > 0 ? "많아요" : "적어요"}`,
  };
}

export type MonthSummaryView = ReturnType<typeof monthSummary>;

/** 이번 달 지출 상위 분류와 기타. pct 는 전체 지출에서 차지하는 비율(%). */
export function monthCategories(txns: readonly Txn[], now: Date) {
  const rows = chartCategories(categoryShare(txns, "expense", now));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return {
    total,
    rows: rows.map(({ cat, amount }) => ({ cat, amount, pct: total ? Math.round((amount / total) * 100) : 0 })),
  };
}

/** 월별 막대의 높이(%). 마지막이 이번 달이다. */
export function monthTrend(txns: readonly Txn[], now: Date) {
  const { in: income, out: expense, months } = monthlyTotals(txns, now);
  const max = Math.max(1, ...income, ...expense);
  return months.map((label, index) => ({
    label, current: index === months.length - 1,
    incomeHeight: (income[index] / max) * 100, expenseHeight: (expense[index] / max) * 100,
  }));
}

export type MonthTrend = ReturnType<typeof monthTrend>;
