import type { MemoStats } from "./memoStatus";
import styles from "./MemoEditor.module.css";

export interface MemoStatusLineProps {
  /** 저장 상태. 이 글자만 바뀔 때 읽어 준다. */
  status: string;
  stats: MemoStats;
  /** 주면 상태 뒤에 최종 편집 시각을 붙인다(PC). */
  updatedLabel?: string;
}

/** 바닥의 저장 상태와 분량. */
export function MemoStatusLine({ status, stats, updatedLabel }: MemoStatusLineProps) {
  return (
    <div className={styles.statusLine}>
      <span>
        <span role="status">{status}</span>
        {updatedLabel !== undefined && ` · 최종 편집 ${updatedLabel}`}
      </span>
      <span>{stats.chars}자 · {stats.words}단어 · 읽는 시간 {stats.minutes}분</span>
    </div>
  );
}
