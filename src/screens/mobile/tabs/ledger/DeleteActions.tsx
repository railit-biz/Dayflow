import type { ReactNode } from "react";
import { ConfirmActions } from "@/components/ConfirmActions";
import { Button } from "@/components/ui";
import styles from "./panels.module.css";

interface DeleteActionsProps {
  /** 버튼 이름에 붙는 대상 — "식비 예산" → "식비 예산 삭제" */
  name: string;
  busy: boolean;
  note?: string;
  onAsk?: () => void;
  onRemove: () => void;
  /** 삭제 앞에 함께 두는 수정 버튼 */
  children?: ReactNode;
}

/** 항목의 수정·삭제 버튼. 삭제는 한 번 더 묻는다. */
export function DeleteActions({ name, busy, note, onAsk, onRemove, children }: DeleteActionsProps) {
  return (
    <div className={styles.actions}>
      <ConfirmActions name={name} label="삭제" variant="ghost" busy={busy} note={note} onOpen={onAsk}
        confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${name} 삭제 확정`} onClick={onRemove}>삭제 확정</Button>}>
        {children}
      </ConfirmActions>
    </div>
  );
}
