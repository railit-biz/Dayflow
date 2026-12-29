import { cx } from "./cx";
import styles from "./Dot.module.css";

// 색 점 — 일정 분류(eventColor), 막대·그래프 범례. 장식이라 낭독되지 않는다.
// 색만으로 뜻을 전하지 않도록 이름을 옆 글자나 접근성 이름에 꼭 적는다.

export interface DotProps {
  /** CSS 색. 토큰을 쓴다: eventColor(event), "var(--income)" */
  color: string;
  /** 지름(px). 기본 8. 달력 칸 6, 일정 상세 10. */
  size?: 6 | 8 | 10;
  /** square: 범례의 네모(모서리 3) */
  shape?: "circle" | "square";
  className?: string;
}

export function Dot({ color, size = 8, shape = "circle", className }: DotProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(styles.dot, shape === "square" && styles.square, className)}
      style={{ width: size, height: size, background: color }}
    />
  );
}
