import { Button, Notice } from "@/components/ui";
import styles from "./MemoEditor.module.css";

export interface MemoNoticesProps {
  saveError: string;
  imageError: string;
  deleteError: string;
  onRetrySave: () => void;
}

/** 저장·이미지·삭제 실패. 모바일에서는 본문을 내려도 머리 바로 아래에 남는다. */
export function MemoNotices({ saveError, imageError, deleteError, onRetrySave }: MemoNoticesProps) {
  if (!saveError && !imageError && !deleteError) return null;
  return (
    <div className={styles.notices}>
      {saveError && (
        <Notice tone="alert" action={<Button size="sm" onClick={onRetrySave}>다시 저장</Button>}>
          <span role="alert">{saveError}</span>
        </Notice>
      )}
      {imageError && <Notice tone="alert" role="alert">{imageError}</Notice>}
      {deleteError && <Notice tone="alert" role="alert">{deleteError}</Notice>}
    </div>
  );
}
