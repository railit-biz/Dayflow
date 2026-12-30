import { categoryShare, currentMonthSummary, monthlyTotals } from "@/data/transactions";
import { MONTHS, toLocalYm, toLocalYmd } from "@/lib/date";
import type { Txn } from "@/types";

/** 앞 달과 비교한 지출 증감(%). wholeMonth 면 두 달을 통째로, 아니면 now 의 날까지만 견준다. */
export function spendingChange(txns: readonly Txn[], now: Date, wholeMonth = false) {
  const today = wholeMonth ? `${toLocalYm(now)}-31` : toLocalYmd(now);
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

/** "2026-11" → 그 달을 가리키는 날짜. 이번 달이면 오늘 그대로다. */
export function monthDate(month: string, now: Date): Date {
  if (month === toLocalYm(now)) return now;
  const [year, m] = month.split("-").map(Number);
  return new Date(year, m - 1, 1);
}

/** 고른 달의 수입·지출 합계와 건수, 앞 달과 비교한 한 줄. 이번 달은 지난달 이맘때와 견준다. */
export function monthSummary(txns: readonly Txn[], now: Date, selected = toLocalYm(now)) {
  const date = monthDate(selected, now);
  const current = selected === toLocalYm(now);
  const { key, income, expense } = currentMonthSummary(txns, date);
  const month = MONTHS[date.getMonth()];
  let inCount = 0;
  let outCount = 0;
  for (const txn of txns) {
    if (!txn.date.startsWith(key)) continue;
    if (txn.type === "in") inCount++;
    else outCount++;
  }
  // 아직 오지 않은 달은 견줄 것이 없다.
  const change = selected > toLocalYm(now) ? null : spendingChange(txns, date, !current);
  const base = current ? "지난달 이맘때" : MONTHS[(date.getMonth() + 11) % 12];
  return {
    current, month, label: `${date.getFullYear()}년 ${month}`,
    income, expense, inCount, outCount,
    change: change === null ? null : change === 0 ? current ? "지난달 이맘때와 지출이 같아요" : `${base}과 지출이 같아요` :
      `${base}보다 지출 ${Math.abs(change)}% ${change > 0 ? "많아요" : "적어요"}`,
  };
}

export type MonthSummaryView = ReturnType<typeof monthSummary>;

/** now 가 든 달의 지출 상위 분류와 기타. pct 는 전체 지출에서 차지하는 비율(%). */
export function monthCategories(txns: readonly Txn[], now: Date) {
  const rows = chartCategories(categoryShare(txns, "expense", now));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return {
    total,
    rows: rows.map(({ cat, amount }) => ({ cat, amount, pct: total ? Math.round((amount / total) * 100) : 0 })),
  };
}

/** 월별 막대의 높이(%). 마지막이 now 가 든 달이다. */
export function monthTrend(txns: readonly Txn[], now: Date) {
  const { in: income, out: expense, months } = monthlyTotals(txns, now);
  const max = Math.max(1, ...income, ...expense);
  return months.map((label, index) => ({
    label, current: index === months.length - 1,
    incomeHeight: (income[index] / max) * 100, expenseHeight: (expense[index] / max) * 100,
  }));
}

export type MonthTrend = ReturnType<typeof monthTrend>;
