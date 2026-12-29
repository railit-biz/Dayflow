import { cx } from "./cx";
import styles from "./StackedBar.module.css";

// 전체를 몇 몫으로 나눈 막대(실지급액·보험·세금, 원금·이자).
// 색만으로 구분하지 않도록 이름과 금액을 적은 범례를 옆에 꼭 둔다. 범례의 네모는 Dot shape="square".

export type StackedTone = "ink" | "mid" | "light";

/** 몫의 색. 범례 네모(Dot 의 color)에도 같은 값을 쓴다. */
export const STACKED_COLOR: Record<StackedTone, string> = {
  ink: "var(--ink)",
  mid: "var(--control-line)",
  light: "var(--line-strong)",
};

export interface StackedBarProps {
  /** 그림을 대신하는 문장. 예: "실지급액 86%, 4대 보험 9%, 소득세 5%" */
  label: string;
  /** 음수와 0 은 그리지 않는다. 모두 0 이하면 막대 자체를 그리지 않는다. */
  parts: ReadonlyArray<{ value: number; tone: StackedTone }>;
  className?: string;
}

export function StackedBar({ label, parts, className }: StackedBarProps) {
  const visible = parts.filter((part) => part.value > 0);
  if (visible.length === 0) return null;
  return (
    <div role="img" aria-label={label} className={cx(styles.bar, className)}>
      {visible.map((part) => (
        <span key={part.tone} style={{ flexGrow: part.value, background: STACKED_COLOR[part.tone] }} />
      ))}
    </div>
  );
}
