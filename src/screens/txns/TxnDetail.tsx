import { useState } from "react";
import { useConfirmFocus } from "@/components/ConfirmActions";
import { Icon } from "@/components/Icon";
import { Amount, Button, Card, EmptyState, Field, KeyValueList } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import type { Txn, TxnDraft } from "@/types";
import styles from "./TxnsPage.module.css";

interface TxnDetailProps {
  txn: Txn | null;
  /** 복제한 거래에 넣을 날짜(YYYY-MM-DD) */
  today: string;
  onAdd?: (prefill?: TxnDraft) => void;
  onEdit?: (txn: Txn) => void;
  failedMemo?: string;
  savingMemo: boolean;
  onSaveMemo: (txn: Txn, memo: string) => Promise<boolean>;
  onDelete: (txn: Txn) => Promise<void>;
}

export function TxnDetail({ txn, today, onAdd, onEdit, savingMemo, failedMemo, onSaveMemo, onDelete }: TxnDetailProps) {
  const [draftMemo, setMemo] = useState<string>();
  const savedMemo = txn?.memo ?? txn?.note ?? "";
  const memo = draftMemo ?? failedMemo ?? savedMemo;
  const { open: confirmDel, trigger, cancel, ask, dismiss, close } = useConfirmFocus();

  if (!txn) {
    return (
      <Card as="aside" className={styles.detail} aria-label="선택한 거래">
        <EmptyState compact title="거래를 고르면 자세히 보여요" />
      </Card>
    );
  }

  const isIn = txn.type === "in";
  const saveMemo = () => {
    if (!savingMemo && (memo !== savedMemo || failedMemo != null)) {
      void onSaveMemo(txn, memo).then((saved) => { if (saved) setMemo(undefined); });
    } else {
      setMemo(undefined);
    }
  };

  return (
    <Card as="aside" className={styles.detail} aria-label="선택한 거래">
      <div className={styles.detailHead}>
        <h2>{txn.label}{txn.note && <span> {txn.note}</span>}</h2>
        <Amount value={txn.amount} type={isIn ? "in" : "out"} size="xl" className={styles.detailAmount} />
      </div>

      <KeyValueList divided items={[
        { label: "일시", value: dotDate(txn.date) + (txn.time ? ` ${txn.time}` : "") },
        { label: "유형", value: isIn ? "수입" : "지출" },
        ...(txn.counterparty ? [{ label: isIn ? "입금자" : "받는 분", value: txn.counterparty }] : []),
        { label: "분류", value: txn.cat || "—" },
      ]} />

      <Field label="메모" hint="칸 밖을 누르면 저장돼요."
        error={failedMemo != null ? "메모가 저장되지 않았어요. 다시 저장해 주세요." : ""}>
        <textarea rows={3} value={memo} readOnly={savingMemo} placeholder="이 거래에 남길 말"
          onChange={(event) => setMemo(event.target.value)} onBlur={saveMemo} />
      </Field>

      {confirmDel ? (
        <div className={styles.detailActions} role="group" aria-label={`${txn.label} 삭제 확인`}>
          <span className={styles.confirmText}>정말 삭제할까요?</span>
          <Button ref={cancel} size="sm" onClick={dismiss}>아니요</Button>
          <Button size="sm" variant="danger" onClick={() => { close(); void onDelete(txn); }}>삭제</Button>
        </div>
      ) : (
        <div className={`${styles.detailActions} ${styles.evenly}`}>
          <Button disabled={savingMemo} onClick={() => onEdit?.({ ...txn, memo, note: memo })}>
            <Icon name="edit" size={16} />
            수정
          </Button>
          <Button onClick={() => onAdd?.({ ...txn, memo, note: memo, id: undefined, date: today, label: `${txn.label} (복제)` })}>
            <Icon name="copy" size={16} />
            복제
          </Button>
          <Button ref={trigger} variant="danger" disabled={savingMemo} onClick={ask}>
            <Icon name="trash" size={16} />
            삭제
          </Button>
        </div>
      )}
    </Card>
  );
}
