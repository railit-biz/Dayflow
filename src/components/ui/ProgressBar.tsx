import type { HTMLAttributes } from "react";
import type { BudgetStatus } from "@/lib/budget-status";
import { cx } from "./cx";
import styles from "./ProgressBar.module.css";

// 비율 막대. 예산 상태(lib/budget-status)의 normal · near · over 를 그대로 tone 에 넣는다.
// 낭독 방식은 둘 중 하나를 고른다.
// - 이름 + 값: label="외식 예산 사용률" valueText="116% 사용, ₩12,600 초과" → role="progressbar"
// - 문장 하나: label="예산의 44% 사용, 이번 달은 42% 지났어요" → role="img" (경과선처럼 값이 둘일 때)

export type ProgressTone = BudgetStatus | "muted";

interface ProgressBarOwnProps {
  /** 채울 비율(%). 0~100 밖의 값은 끝에 맞춘다. */
  value: number;
  label: string;
  valueText?: string;
  tone?: ProgressTone;
  /** 높이 8. 기본 12. */
  thin?: boolean;
  /** 경과 위치(%) — 막대 위아래로 나온 빨간 선. 홈의 "오늘". */
  marker?: number;
  /** 기준 위치(%) — 막대 안의 밝은 틈. 초과한 막대에서 예산이 있던 자리(예산 ÷ 지출). */
  mark?: number;
  className?: string;
}

export type ProgressBarProps = ProgressBarOwnProps &
  Omit<HTMLAttributes<HTMLDivElement>, keyof ProgressBarOwnProps | "children" | "role">;

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0);

export function ProgressBar({
  value,
  label,
  valueText,
  tone = "normal",
  thin = false,
  marker,
  mark,
  className,
  ...rest
}: ProgressBarProps) {
  const filled = clamp(value);
  const semantics = valueText === undefined
    ? { role: "img" }
    : {
        role: "progressbar",
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": Math.round(filled),
        "aria-valuetext": valueText,
      };
  return (
    <div {...rest} {...semantics} aria-label={label} className={cx(styles.track, thin && styles.thin, className)}>
      <div className={cx(styles.fill, styles[tone])} style={{ width: `${filled}%` }} />
      {mark !== undefined && <div className={styles.mark} style={{ left: `${clamp(mark)}%` }} />}
      {marker !== undefined && <div className={styles.marker} style={{ left: `${clamp(marker)}%` }} />}
    </div>
  );
}
