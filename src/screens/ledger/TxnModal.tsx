import { useState } from "react";
import { Modal } from "@/components/Modal";
import { useModalAction, type ModalAction } from "@/components/ModalActions";
import form from "@/components/ModalForm.module.css";
import { useTransactions } from "@/data/transactions";
import type { TxnDraft, TxnType } from "@/types";
import { TxnModalForm } from "./TxnModalForm";
import { TxnModalQuick } from "./TxnModalQuick";
import { useQuickEntry } from "./useQuickEntry";

// ============================================================
// TXN MODAL — 빠른 기록(한 줄) · 기록 폼(추가·수정 공용)
// ============================================================
export interface TxnModalProps {
  onClose: () => void;
  /** 있으면 폼으로 연다. id 가 없으면(복제) 새 기록으로 저장된다. */
  editing?: TxnDraft;
  onDelete?: (txn: TxnDraft) => Promise<unknown>;
  onSave: (txn: TxnDraft) => Promise<unknown>;
  /** 상단 빠른 기록 입력에서 넘어온 한 줄 (§8.5) */
  initialQuickText?: string;
}

export function TxnModal({
  onClose,
  editing,
  onDelete,
  onSave,
  initialQuickText,
}: TxnModalProps) {
  // 빠른 기록에서 "자세히 입력"으로 넘어올 때 해석한 내용을 들고 온다.
  const [draft, setDraft] = useState<TxnDraft | null>(editing ?? null);
  // 폼에서 되돌아왔을 때 적던 한 줄이 남아 있게 한다.
  const [quickText, setQuickText] = useState(initialQuickText ?? "");
  const [quickType, setQuickType] = useState<TxnType>("out");
  const fromQuick = !editing;
  const action = useModalAction(onClose);
  return (
    <Modal label="거래" overlayClassName={form.fromTop} onClose={action.close}>
      {draft ? (
        <TxnModalForm
          action={action}
          draft={draft}
          onDelete={onDelete}
          onSave={onSave}
          onBack={fromQuick ? () => {
            action.clearError();
            setDraft(null);
          } : undefined}
        />
      ) : (
        <QuickEntry
          action={action}
          onSave={onSave}
          initialText={quickText}
          type={quickType}
          onTypeChange={setQuickType}
          onDetailed={(next, text) => {
            action.clearError();
            setQuickText(text);
            setDraft(next);
          }}
        />
      )}
    </Modal>
  );
}

/** 저장소와 훅을 잇기만 한다. 모양은 TxnModalQuick 에 있다. */
function QuickEntry({ action, onSave, onDetailed, initialText, type, onTypeChange }: {
  action: ModalAction;
  onSave: TxnModalProps["onSave"];
  /** 자세히 입력 — 지금까지 해석한 내용과 적던 한 줄을 넘긴다. */
  onDetailed: (draft: TxnDraft, text: string) => void;
  initialText: string;
  type: TxnType;
  onTypeChange: (type: TxnType) => void;
}) {
  const { all } = useTransactions();
  const entry = useQuickEntry({ all, type, initialText, action, onSave, onDetailed, onTypeChange });
  return <TxnModalQuick {...entry} type={type} action={action} />;
}
