import { singleLine } from "./memoStatus";
import styles from "./MemoEditor.module.css";

export interface MemoTitleProps {
  value: string;
  onChange: (title: string) => void;
  onCommit: () => void;
  /** Enter 로 본문으로 넘어간다. */
  onEnter: () => void;
}

/** 긴 제목은 줄을 바꿔 보여 주지만 값은 한 줄이다. 높이는 뒤에 겹친 같은 글자가 정한다. */
export function MemoTitle({ value, onChange, onCommit, onEnter }: MemoTitleProps) {
  return (
    <div className={styles.title} data-value={value}>
      <textarea
        rows={1}
        value={value}
        enterKeyHint="next"
        onChange={(event) => onChange(singleLine(event.target.value))}
        onBlur={onCommit}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter();
        }}
        placeholder="제목을 입력하세요…"
        aria-label="메모 제목"
      />
    </div>
  );
}
