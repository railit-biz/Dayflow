import { useMemo, useState } from "react";
import { useLedgerRules } from "@/data/LedgerProvider";
import { dueDate, firstMonth, FREE_RULES } from "@/lib/ledger-rules";
import { catsFor, catsWith } from "@/lib/txn-parse";
import type { Txn, TxnType } from "@/types";
import { moneyDigits, ruleFormError, type RuleFormError } from "./ledgerForm";

/** 분류별 예산(budget)이나 반복 거래의 추가·금액 수정·삭제. */
export function useRuleForm(rows: readonly Txn[], budget: boolean) {
  const { rules, busy, run, pro, today } = useLedgerRules();
  const [type, setType] = useState<TxnType>("out");
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState("식비");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(Number(today.slice(8)));
  const [editingId, setEditingId] = useState<string>();
  const [invalid, setInvalid] = useState<RuleFormError | null>(null);
  const categories = useMemo(() => {
    const used = rows.filter((row) => row.type === type && (row.cat?.length ?? 0) <= 80).map((row) => row.cat);
    return catsWith(type, [...used, category]);
  }, [rows, type, category]);

  const group = rules.filter((rule) => (rule.kind === "budget") === budget);
  const editing = group.find((rule) => rule.id === editingId);
  const start = firstMonth(today, day);
  const reset = () => { setEditingId(undefined); setAmount(""); setLabel(""); setInvalid(null); };

  return {
    type, label, category, amount, day, categories, editing, invalid, busy, pro,
    count: group.length,
    full: !pro && group.length >= FREE_RULES,
    /** 지금 등록하면 처음 기록되는 날(YYYY-MM-DD) */
    firstDate: dueDate(start, day),
    setLabel, setCategory, setDay, reset,
    setType: (next: TxnType) => { setType(next); setCategory(catsFor(next)[0]); },
    setAmount: (value: string) => setAmount(moneyDigits(value, 13)),
    edit: (id: string) => {
      const rule = group.find((item) => item.id === id);
      if (!rule) return;
      setEditingId(id); setAmount(String(rule.amount)); setInvalid(null);
    },
    submit: async () => {
      const problem = ruleFormError(amount, label, !editing && !budget);
      setInvalid(problem);
      if (problem) return false;
      const saved = await run(editing ? { id: editing.id, amount: Number(amount) } : { add: {
        kind: budget ? "budget" : type, label: budget ? category : label.trim(), category,
        amount: Number(amount), billing_day: budget ? 1 : day, next_month: start,
      } });
      if (saved) reset();
      return saved;
    },
    remove: async (id: string) => {
      const removed = await run({ id });
      // 다른 규칙을 지울 때는 적던 내용을 남긴다.
      if (removed && id === editingId) reset();
      return removed;
    },
  };
}

export type RuleForm = ReturnType<typeof useRuleForm>;
