import { Icon } from "@/components/Icon";
import { Button, IconButton } from "@/components/ui";
import styles from "./MonthNavigation.module.css";

interface MonthNavigationProps {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  onToday?: () => void;
  /** 지금 달로 돌아가는 버튼의 글 */
  todayLabel?: string;
  /** sm 36(PC) · md 44(모바일) */
  size?: "sm" | "md";
}

export function MonthNavigation({ label, onPrevious, onNext, onToday, todayLabel = "오늘", size = "sm" }: MonthNavigationProps) {
  return (
    <div className={styles.nav} role="group" aria-label="월 이동">
      <IconButton size={size} aria-label="이전 달" onClick={onPrevious}>
        <Icon name="chevronLeft" />
      </IconButton>
      <span className={styles.label} aria-live="polite">{label}</span>
      <IconButton size={size} aria-label="다음 달" onClick={onNext}>
        <Icon name="chevronRight" />
      </IconButton>
      {onToday && (
        <Button size={size} variant="ghost" onClick={onToday}>
          {todayLabel}
        </Button>
      )}
    </div>
  );
}
