import { useState } from "react";
import { useTransactions } from "@/data/transactions";
import { useQuickTxn } from "@/hooks/useQuickTxn";
import { catsWith, quickToDraft, txnAmountError, type FrequentRecord } from "@/lib/txn-parse";
import { SAVE_FAILED, useSheetAction } from "@/screens/mobile/sheets/useSheetAction";
import type { TxnDraft, TxnType } from "@/types";

/** 새 거래 시트의 상태와 저장. 빠른 기록에서 해석한 값은 자세히 입력으로 이어진다. */
export function useAddTxn(initialType: TxnType, onClose: () => void) {
  const { all, upsert } = useTransactions();
  const [mode, setMode] = useState<"quick" | "detailed">("quick");
  const [type, setType] = useState<TxnType>(initialType);
  const { text, parsed, frequent, edit, pick, fixCat, fixDate, readCat } = useQuickTxn(all, type);
  const [detailInitial, setDetailInitial] = useState<TxnDraft>({});
  const [detailedChanged, setDetailedChanged] = useState(false);
  const [error, setError] = useState("");
  const action = useSheetAction(
    onClose,
    (detailedChanged || !!text.trim()) && "저장하지 않은 거래 기록을 지울까요?",
  );

  const save = (draft: TxnDraft) => {
    setError("");
    return action.run(
      () => upsert(draft),
      draft.type === "in" ? "수입을 기록했어요" : "지출을 기록했어요",
      SAVE_FAILED,
    );
  };

  const saveQuick = () => {
    if (!parsed || parsed.dateError) return;
    const amountError = txnAmountError(parsed.amount);
    if (amountError) {
      setError(amountError);
      return;
    }
    void save(quickToDraft(parsed, type));
  };

  const openDetailed = () => {
    // 지금까지 해석한 값을 그대로 넘겨 이어서 고친다.
    setDetailInitial(parsed
      ? { ...quickToDraft(parsed, type), label: parsed.fallbackLabel ? "" : parsed.label }
      : { type });
    setError("");
    setMode("detailed");
  };

  const leaveDetailed = () => {
    if (detailedChanged && !window.confirm("자세히 입력에서 변경한 내용을 지울까요?")) return;
    setDetailedChanged(false);
    action.clearError();
    setError("");
    setMode("quick");
  };

  return {
    mode, action, detailInitial, setDetailedChanged, save, saveQuick, openDetailed, leaveDetailed,
    type, text, parsed, frequent, fixCat, fixDate,
    // 기본 목록에 없는 분류로 읽었으면 다른 것으로 고친 뒤에도 다시 고를 수 있게 둔다.
    cats: catsWith(type, [readCat]),
    error: error || action.error,
    changeType: (next: TxnType) => {
      setType(next);
      edit(text);
      setError("");
    },
    changeText: (value: string) => {
      edit(value);
      setError("");
    },
    pick: (record: FrequentRecord) => {
      pick(record);
      setError("");
    },
  };
}
