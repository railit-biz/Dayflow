import { SAVE_FAILED, type ModalAction } from "@/components/ModalActions";
import { useQuickTxn } from "@/hooks/useQuickTxn";
import { quickToDraft } from "@/lib/txn-parse";
import type { Txn, TxnDraft, TxnType } from "@/types";
import { quickEntryCheck, quickToForm } from "./quickEntry";

interface QuickEntryOptions {
  all: readonly Txn[];
  type: TxnType;
  initialText: string;
  action: ModalAction;
  onSave: (txn: TxnDraft) => Promise<unknown>;
  onDetailed: (draft: TxnDraft, text: string) => void;
  onTypeChange: (type: TxnType) => void;
}

/** 빠른 기록의 입력과 저장 */
export function useQuickEntry({ all, type, initialText, action, onSave, onDetailed, onTypeChange }: QuickEntryOptions) {
  const { text, parsed, frequent, edit, pick } = useQuickTxn(all, type, initialText);
  const { canSave, problem } = quickEntryCheck(parsed);
  return {
    text, parsed, frequent, canSave, problem, edit, pick,
    changeType: (next: TxnType) => { edit(text); onTypeChange(next); },
    save: () => {
      if (parsed && canSave) void action.run(() => onSave(quickToDraft(parsed, type)), SAVE_FAILED);
    },
    openForm: () => onDetailed(quickToForm(parsed, type), text),
  };
}
