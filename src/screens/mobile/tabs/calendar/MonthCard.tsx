import { Icon } from "@/components/Icon";
import { Button, Card, Dot, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { DOW, toLocalYmd } from "@/lib/date";
import { monthGrid } from "@/screens/calendar/monthGrid";
import type { CalendarEvent } from "@/types";
import { dotColors, moveMonth } from "./monthEvents";
import styles from "../Calendar.module.css";

export interface MonthCardProps {
  /** 고른 날 (YYYY-MM-DD). 보이는 달도 이 날짜의 달. */
  date: string;
  today: string;
  events: ReadonlyMap<string, readonly CalendarEvent[]>;
  onDateChange: (date: string) => void;
}

export function MonthCard({ date, today, events, onDateChange }: MonthCardProps) {
  const [year, month] = date.split("-").map(Number);
  const isToday = date === today;

  return (
    <Card as="section" padding="none" className={styles.month} aria-labelledby="m-cal-month">
      <div className={styles.head}>
        <h2 id="m-cal-month" className={styles.title}>{year}년 {month}월</h2>
        <div className={styles.nav}>
          {/* disabled 로 막으면 누른 뒤 포커스가 사라져 aria-disabled 로 알린다 */}
          <Button
            variant="ghost"
            className={styles.todayButton}
            aria-disabled={isToday || undefined}
            onClick={() => { if (!isToday) onDateChange(today); }}
          >
            오늘
          </Button>
          <IconButton aria-label="이전 달" variant="ghost" onClick={() => onDateChange(moveMonth(date, -1, today))}>
            <Icon name="chevronLeft" size={18} />
          </IconButton>
          <IconButton aria-label="다음 달" variant="ghost" onClick={() => onDateChange(moveMonth(date, 1, today))}>
            <Icon name="chevronRight" size={18} />
          </IconButton>
        </div>
      </div>
      <div className={styles.grid}>
        {DOW.map((dow) => (
          <span key={dow} className={styles.dow} aria-hidden="true">{dow}</span>
        ))}
        {monthGrid(year, month - 1).map((cell) => {
          const key = toLocalYmd(cell.date);
          // 앞뒤 달 날짜는 자리만 채우고 누를 수 없다.
          if (cell.muted) {
            return <span key={key} className={cx(styles.day, styles.muted)} aria-hidden="true"><span>{cell.d}</span></span>;
          }
          const list = events.get(key) ?? [];
          return (
            <button
              key={key}
              type="button"
              className={styles.day}
              aria-pressed={key === date}
              aria-current={key === today ? "date" : undefined}
              aria-label={`${month}월 ${cell.d}일${key === today ? " 오늘" : ""}${list.length ? `, 일정 ${list.length}건` : ""}`}
              onClick={() => onDateChange(key)}
            >
              <span className={styles.num}>{cell.d}</span>
              <span className={styles.dots} aria-hidden="true">
                {dotColors(list).map((color) => <Dot key={color} color={color} size={6} />)}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
