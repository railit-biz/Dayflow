import type { CSSProperties } from "react";
import { Badge, Card, Dot } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { EVENT_CATEGORY_COLORS, eventColor } from "@/lib/categories";
import { GOOGLE_COLOR, GOOGLE_LABEL } from "@/lib/google-calendar/calendar-events";
import { DOW } from "@/lib/date";
import { cellTime, type CalendarCell } from "./calendarMonth";
import styles from "./MonthCard.module.css";

const weekend = (dow: number) => cx(dow === 0 && styles.sun, dow === 6 && styles.sat);

export interface MonthCardProps {
  /** "2026년 12월" */
  title: string;
  cells: readonly CalendarCell[];
  /** 구글 캘린더를 연결했으면 범례에 더한다. */
  google: boolean;
  onSelect: (date: string) => void;
}

/** 월 달력과 일정 분류 범례 */
export function MonthCard({ title, cells, google, onSelect }: MonthCardProps) {
  return (
    <Card as="section" padding="none" aria-label={`${title} 달력`} className={styles.card}>
      <div className={styles.dows} aria-hidden="true">
        {DOW.map((name, dow) => (
          <span key={name} className={cx(styles.dow, weekend(dow))}>{name}</span>
        ))}
      </div>
      <div className={styles.grid}>
        {cells.map((cell) => <DayCell key={cell.date} cell={cell} onSelect={onSelect} />)}
      </div>
      <div className={styles.legend}>
        <h2 className={styles.legendTitle}>일정 분류</h2>
        <ul className={styles.legendList}>
          {EVENT_CATEGORY_COLORS.map(([name, color]) => (
            <li key={name}><Dot color={color} />{name}</li>
          ))}
          {google && <li><Dot color={GOOGLE_COLOR} />{GOOGLE_LABEL}</li>}
        </ul>
      </div>
    </Card>
  );
}

function DayCell({ cell, onSelect }: { cell: CalendarCell; onSelect: (date: string) => void }) {
  return (
    <button
      type="button"
      className={cx(styles.cell, cell.muted && styles.muted, cell.today && styles.today, cell.selected && styles.selected)}
      aria-current={cell.today ? "date" : undefined}
      aria-label={cell.label}
      aria-pressed={cell.selected}
      onClick={() => onSelect(cell.date)}
    >
      <span className={cx(styles.num, weekend(cell.dow))}>
        {cell.day}
        {cell.today && <Badge tone="highlight" className={styles.todayBadge}>오늘</Badge>}
      </span>
      {cell.events.map(({ event }) => (
        <span
          key={event.id}
          className={styles.event}
          title={[event.cat, event.title].filter(Boolean).join(" · ")}
          style={{ "--event-color": eventColor(event) } as CSSProperties}
        >
          <span className={styles.time}><Dot color="var(--event-color)" size={6} />{cellTime(event)}</span>
          <span className={styles.eventTitle}>{event.title}</span>
        </span>
      ))}
      {cell.more > 0 && <span className={styles.more}>+{cell.more}개</span>}
    </button>
  );
}
