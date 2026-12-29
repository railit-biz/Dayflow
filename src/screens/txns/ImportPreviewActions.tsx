import { Amount, Button } from "@/components/ui";
import type { importSummary } from "@/lib/transaction-import";
import styles from "./TransactionImport.module.css";

export type Leave = "close" | "back";

interface ImportPreviewActionsProps {
  summary: ReturnType<typeof importSummary>;
  busy: boolean;
  /** 고친 내용이 있는데 나가려 할 때 무엇을 하려 했는지. 없으면 null */
  leaving: Leave | null;
  onStay: () => void;
  onLeave: () => void;
  onBack: () => void;
  onSave: () => void;
  onShowInvalid: () => void;
}

/** 2단계 바닥: 합계와 가져오기, 또는 나가기 전 확인 */
export function ImportPreviewActions({ summary, busy, leaving, onStay, onLeave, onBack, onSave, onShowInvalid }: ImportPreviewActionsProps) {
  if (leaving) {
    return (
      <>
        <p className={styles.leave} role="alert">
          고친 내용이 사라져요. {leaving === "back" ? "다시 붙여넣을까요?" : "창을 닫을까요?"}
        </p>
        <Button variant="ghost" autoFocus onClick={onStay}>계속 고치기</Button>
        <Button variant="danger" onClick={onLeave}>{leaving === "back" ? "다시 붙여넣기" : "닫기"}</Button>
      </>
    );
  }
  return (
    <>
      <div className={styles.total}>
        <span className={styles.sums} aria-live="polite">
          <span>수입 <Amount value={summary.income} type="in" /></span>
          <span>지출 <Amount value={summary.expense} type="out" className={styles.expense} /></span>
        </span>
        {summary.invalidCount > 0 && (
          <button type="button" className={styles.blocked} onClick={onShowInvalid}>
            거래명이 빈 {summary.invalidCount}건을 채워 주세요
          </button>
        )}
      </div>
      <Button variant="ghost" disabled={busy} onClick={onBack}>다시 붙여넣기</Button>
      <Button variant="primary" disabled={busy || !summary.items.length || summary.invalid} onClick={onSave}>
        {busy ? "저장 중…" : `${summary.items.length}건 가져오기`}
      </Button>
    </>
  );
}
