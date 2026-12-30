import { currentMonthSummary } from "@/data/transactions";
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
export function monthSummary(txns: readonly Txn[], now: Date, selected: string) {
  const date = monthDate(selected, now);
  const thisMonth = toLocalYm(now);
  const current = selected === thisMonth;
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
  const percent = selected > thisMonth ? null : spendingChange(txns, date, !current);
  const base = current ? "지난달 이맘때" : MONTHS[(date.getMonth() + 11) % 12];
  let change: string | null = null;
  if (percent === 0) change = `${base}${current ? "와" : "과"} 지출이 같아요`;
  else if (percent !== null) {
    change = `${base}보다 지출 ${Math.abs(percent)}% ${percent > 0 ? "많아요" : "적어요"}`;
  }
  return { current, month, label: `${date.getFullYear()}년 ${month}`, income, expense, inCount, outCount, change };
}
