import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import styles from "./TransactionImport.module.css";

/** 3단계 본문. count 가 0 이면 되돌린 뒤다. */
export function ImportResult({ count, confirmUndo }: { count: number; confirmUndo: boolean }) {
  return (
    <div className={styles.receipt} role="status">
      <Icon name="check" size={32} />
      <strong>{count ? `${count}건을 가져왔어요` : "이번에 가져온 거래를 모두 되돌렸어요"}</strong>
      {count > 0 && (
        <p>{confirmUndo
          ? "이번에 추가한 거래만 삭제할까요? 기존 거래는 그대로 남아요."
          : "이 창을 닫기 전까지 이번에 가져온 거래를 한 번에 되돌릴 수 있어요."}</p>
      )}
    </div>
  );
}

export function ImportResultActions({ count, confirmUndo, busy, onConfirmUndo, onUndo, onFinish }: {
  count: number;
  confirmUndo: boolean;
  busy: boolean;
  onConfirmUndo: (confirm: boolean) => void;
  onUndo: () => void;
  onFinish: () => void;
}) {
  return (
    <>
      {count > 0 && (
        <Button disabled={busy} variant="ghost" onClick={() => onConfirmUndo(!confirmUndo)}>
          {confirmUndo ? "취소" : "가져오기 되돌리기"}
        </Button>
      )}
      {confirmUndo && count > 0 ? (
        <Button variant="danger" disabled={busy} onClick={onUndo}>{busy ? "되돌리는 중…" : `${count}건 삭제`}</Button>
      ) : <Button variant="primary" onClick={onFinish}>{count ? "내역 보기" : "닫기"}</Button>}
    </>
  );
}
