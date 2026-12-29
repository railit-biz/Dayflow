import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLedgerRules } from "@/data/LedgerProvider";
import { useSubscriptions } from "@/data/subscriptions";
import { detectPayments, subscriptionCategory } from "@/lib/ledger-automation";
import { dueDate, FREE_RULES, type LedgerRule } from "@/lib/ledger-rules";
import type { Subscription, Txn } from "@/types";

export type PaymentCandidate = ReturnType<typeof detectPayments>[number] & {
  /** 구독으로 등록할 때 쓸 분류 */
  subCategory: string;
  /** 다음 예상 결제일(YYYY-MM-DD) */
  nextDate: string;
};

export function paymentCandidates(rows: readonly Txn[], today: string,
  rules: readonly LedgerRule[], subscriptions: readonly Subscription[]): PaymentCandidate[] {
  return detectPayments(rows, today, rules, subscriptions).map((item) => ({
    ...item, subCategory: subscriptionCategory(item.label, item.category), nextDate: dueDate(item.nextMonth, item.day),
  }));
}

/** 정기결제로 보이는 거래와 구독·반복 거래 등록. */
export function usePaymentCandidates(rows: readonly Txn[]) {
  const { rules, run, pro, today, busy, error } = useLedgerRules();
  const { all, upsert, isLoading, error: subError } = useSubscriptions();
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const statusLine = useRef<HTMLParagraphElement>(null);
  // 등록한 후보는 목록에서 사라지므로 결과 문구로 포커스를 옮긴다.
  const announce = (message: string) => {
    flushSync(() => setStatus(message));
    statusLine.current?.focus();
  };
  const candidates = useMemo(() => paymentCandidates(rows, today, rules, all), [rows, today, rules, all]);
  const available = !isLoading && !error && !subError;

  return {
    candidates, status, statusLine, pro,
    busy: busy || saving,
    /** 규칙과 구독을 모두 확인했는지. 아니면 후보를 보이지 않는다. */
    available,
    /** 보여 줄 후보나 등록 결과가 있는지 */
    visible: available && (candidates.length > 0 || !!status),
    /** 무료 반복 거래 한도가 찼는지 */
    full: !pro && rules.filter((rule) => rule.kind !== "budget").length >= FREE_RULES,
    addSubscription: async ({ label, subCategory, amount, day }: PaymentCandidate) => {
      setSaving(true);
      try {
        await upsert({ name: label, cat: subCategory, price: amount, cycle: "월", day, status: "active" });
        announce(`${label} 구독을 ${subCategory} 분류로 등록했어요.`);
      } catch {
        setStatus("구독 등록 결과를 확인하지 못했어요. 구독 목록을 확인해 주세요.");
      } finally {
        setSaving(false);
      }
    },
    /** 등록했는지 돌려준다. 실패하면 규칙 오류가 켜져 후보 목록이 사라진다. */
    addRepeat: async ({ label, category, amount, day, nextMonth }: PaymentCandidate) => {
      const saved = await run({ add: { kind: "out", category, label, amount, billing_day: day, next_month: nextMonth } });
      if (saved) announce(`${label} 반복 거래를 등록했어요.`);
      return saved;
    },
  };
}

export type PaymentCandidates = ReturnType<typeof usePaymentCandidates>;
