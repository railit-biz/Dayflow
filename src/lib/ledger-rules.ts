import { budgetUsage, type BudgetUsage } from "@/lib/budget-status";
import { toLocalYmd } from "@/lib/date";
import type { Txn } from "@/types";

export type RuleInput = {
  kind: "budget" | "in" | "out";
  category: string;
  label: string;
  amount: number;
  billing_day: number;
  next_month: string;
};
export type LedgerRule = RuleInput & { id: string };
export const FREE_RULES = 3;

export function dueDate(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  return toLocalYmd(new Date(y, m - 1, Math.min(day, new Date(y, m, 0).getDate())));
}

export function firstMonth(today: string, day: number) {
  const month = today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  return dueDate(month, day) < today ? toLocalYmd(new Date(y, m, 1)) : month + "-01";
}

/** 데모는 늘 무료 한도다. DB 의 post_due_ledger_rules() 처럼 한도를 넘는 규칙은 next_month 를 그대로 둔다. */
export function postDemoRules(rules: LedgerRule[], rows: readonly Txn[], today: string) {
  const posted: Txn[] = [];
  let position = 0;
  const updated = rules.map((rule) => {
    if (rule.kind === "budget" || ++position > FREE_RULES) return rule;
    let month = rule.next_month;
    while (month <= today) {
      const date = dueDate(month, rule.billing_day);
      if (date > today) break;
      const amount = rule.kind === "out" ? -rule.amount : rule.amount;
      const matches = (t: Txn) => t.date === date && t.type === rule.kind && t.amount === amount &&
        t.label.trim().toLowerCase() === rule.label.trim().toLowerCase();
      if (!rows.some(matches) && !posted.some(matches)) {
        posted.push({ id: crypto.randomUUID(), label: rule.label, cat: rule.category, type: rule.kind, amount, date, time: "00:00" });
      }
      const [y, m] = month.split("-").map(Number);
      month = toLocalYmd(new Date(y, m, 1));
    }
    return { ...rule, next_month: month };
  });
  return { posted, updated };
}

export function spendingByCategory(rows: readonly Txn[], month: string) {
  const spending = new Map<string, number>();
  for (const row of rows) {
    if (row.type !== "out" || !row.date.startsWith(month)) continue;
    const category = row.cat || "기타";
    spending.set(category, (spending.get(category) ?? 0) + Math.abs(row.amount));
  }
  return spending;
}

export function annualTotals(rows: readonly Txn[], year: number, today: string) {
  const months = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 }));
  let income = 0, expense = 0;
  for (const row of rows) {
    if (!row.date.startsWith(year + "-") || row.date > today) continue;
    const month = months[Number(row.date.slice(5, 7)) - 1];
    if (!month) continue;
    if (row.type === "in") { income += row.amount; month.income += row.amount; }
    else { expense += Math.abs(row.amount); month.expense += Math.abs(row.amount); }
  }
  return { months, income, expense, net: income - expense };
}

/** 무료 한도를 넘겨 멈춘 규칙. 규칙은 등록한 순서대로 온다. */
const isStopped = (index: number, pro: boolean) => !pro && index >= FREE_RULES;

export interface BudgetRow {
  rule: LedgerRule;
  spent: number;
  usage: BudgetUsage;
  /** 무료 한도를 넘겨 알림과 계산에서 빠진 예산 */
  stopped: boolean;
}

/** 분류별 예산과 이번 달 사용량. spending 은 spendingByCategory 의 결과. */
export function budgetRows(rules: readonly LedgerRule[], spending: ReadonlyMap<string, number>, pro: boolean): BudgetRow[] {
  return rules.filter((rule) => rule.kind === "budget").map((rule, index) => {
    const spent = spending.get(rule.category) ?? 0;
    return { rule, spent, usage: budgetUsage(spent, rule.amount), stopped: isStopped(index, pro) };
  });
}

export interface OverBudget { category: string; excess: number }

/** 예산보다 더 쓴 분류. 딱 맞게 쓴 예산과 멈춘 예산은 알리지 않는다. */
export function overBudgets(rows: readonly BudgetRow[]): OverBudget[] {
  return rows.filter((row) => !row.stopped && row.usage.excess > 0)
    .map(({ rule, usage }) => ({ category: rule.category, excess: usage.excess }));
}

export interface RepeatRow {
  rule: LedgerRule;
  /** 다음에 기록할 날짜(YYYY-MM-DD) */
  nextDate: string;
  stopped: boolean;
}

export function repeatRows(rules: readonly LedgerRule[], pro: boolean): RepeatRow[] {
  return rules.filter((rule) => rule.kind !== "budget").map((rule, index) => ({
    rule, nextDate: dueDate(rule.next_month, rule.billing_day), stopped: isStopped(index, pro),
  }));
}
