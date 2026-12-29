import type { ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Marker.module.css";

// 형광펜 — 화면에서 가장 중요한 숫자나 말 하나에만 쓴다.
// 라이트는 글자 아래쪽을 칠하고, 다크와 어두운 구역은 밝은 글자와 겹치지 않게 아래 4px 줄로 바뀐다.

export function Marker({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cx(styles.marker, className)}>{children}</span>;
}
