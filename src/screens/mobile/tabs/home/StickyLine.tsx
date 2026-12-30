import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui/cx";
import type { StickyNote } from "@/types";
import { stickyPreview } from "./stickyPreview";
import styles from "../Home.module.css";

/** 맨 위 스티커 한 장의 미리 보기. 누르면 메모 탭으로 간다. */
export function StickyLine({ note, total, onOpen }: { note: StickyNote; total: number; onOpen: () => void }) {
  const { title, body } = stickyPreview(note);
  return (
    <button
      type="button"
      className={cx(styles.sticky, styles[note.color])}
      onClick={onOpen}
      aria-label={`스티커 메모 ${total}장 · 메모 탭에서 전체 보기`}
    >
      <span className={styles.stickyText}>
        <b>{title}</b>
        {body && <span>{body}</span>}
      </span>
      <span className={styles.stickyMore}>
        전체 {total}
        <Icon name="chevronRight" size={16} />
      </span>
    </button>
  );
}
