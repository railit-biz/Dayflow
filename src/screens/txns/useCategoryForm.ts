import { useState } from "react";
import { useLedgerRules } from "@/data/LedgerProvider";
import { categoryKey, FREE_CATEGORIES } from "@/lib/ledger-automation";
import { catsFor } from "@/lib/txn-parse";
import type { TxnType } from "@/types";

/** 자동 분류 규칙 목록과 추가·변경·삭제. */
export function useCategoryForm() {
  const { categories: { rules, active, busy, change, error }, pro } = useLedgerRules();
  const [kind, setKind] = useState<TxnType>("out");
  const [party, setParty] = useState("");
  const [category, setCategory] = useState("식비");

  return {
    rows: rules.map((rule) => ({ rule, stopped: !active.has(categoryKey(rule.kind, rule.party)) })),
    kind, party, category, busy, error, pro,
    options: catsFor(kind),
    /** 같은 상대방의 규칙이 이미 있어 추가가 아니라 변경이 되는지 */
    exists: active.has(categoryKey(kind, party)),
    full: !pro && rules.length >= FREE_CATEGORIES,
    setParty, setCategory,
    setKind: (next: TxnType) => { setKind(next); setCategory(catsFor(next)[0]); },
    submit: async () => {
      const saved = await change({ kind, party, category });
      if (saved) setParty("");
      return saved;
    },
    remove: (id: string) => change({ remove: id }),
  };
}

export type CategoryForm = ReturnType<typeof useCategoryForm>;
