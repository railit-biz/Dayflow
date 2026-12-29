import { quickToDraft, txnAmountError, type QuickParse } from "@/lib/txn-parse";
import type { TxnDraft, TxnType } from "@/types";

/** 해석한 한 줄을 저장할 수 있는지와, 못 하면 그 이유. 금액이 읽혀야 "점심"만 적고 0원이 저장되는 일을 막는다. */
export function quickEntryCheck(parsed: QuickParse | null) {
  if (!parsed) return { canSave: false, problem: "" };
  if (parsed.dateError) return { canSave: false, problem: parsed.dateError };
  const amountError = txnAmountError(parsed.amount);
  // 금액을 아직 안 적은 것은 오류로 알리지 않고 저장만 막는다.
  return { canSave: !amountError, problem: parsed.amount ? amountError : "" };
}

/** 자세히 입력으로 넘길 값. 내용이 비어 분류 이름을 대신 보여 준 것은 옮기지 않는다. */
export function quickToForm(parsed: QuickParse | null, type: TxnType, now?: Date): TxnDraft {
  if (!parsed) return { type };
  return { ...quickToDraft(parsed, type, now), label: parsed.fallbackLabel ? "" : parsed.label };
}
