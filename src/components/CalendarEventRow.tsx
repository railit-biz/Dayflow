import { Icon } from "./Icon";
import { Badge, Dot, IconButton } from "./ui";
import { cx } from "./ui/cx";
import { eventColor } from "@/lib/categories";
import { spanLabel } from "@/lib/event-span";
import type { CalendarEvent } from "@/types";
import styles from "./CalendarEventRow.module.css";

interface CalendarEventRowProps {
  event: CalendarEvent;
  onEdit?: (event: CalendarEvent) => void;
  dateLabel?: string;
  upcoming?: boolean;
  /** 홈 미니 캘린더의 낮은 줄. 제목이 위로 가고 장소를 뺀다. */
  compact?: boolean;
}

export function CalendarEventRow({ event, onEdit, dateLabel, upcoming, compact }: CalendarEventRowProps) {
  const time = spanLabel(event) || (event.allDay ? "종일" : event.startTime
    ? [event.startTime, event.endTime].filter(Boolean).join("–")
    : "시간 미정");
  const repeat = event.repeat && event.repeat !== "none" ? `${event.repeat} 반복` : "";
  const title = <div className={styles.title}>{event.title}</div>;
  return (
    <div className={cx(styles.row, compact && styles.compact)}>
      <Dot color={eventColor(event)} size={compact ? 8 : 10} className={styles.dot} />
      <div className={styles.body}>
        {compact && title}
        {/* 분류를 색으로만 구분하지 않게 이름을 함께 적는다. */}
        <div className={styles.meta}>{[dateLabel, time, repeat, event.cat].filter(Boolean).join(" · ")}</div>
        {!compact && title}
        {!compact && event.place && <div className={styles.place}>{event.place}</div>}
      </div>
      {upcoming && <Badge tone="highlight">곧</Badge>}
      {event.googleUrl ? (
        <IconButton size="sm" variant="ghost" href={event.googleUrl} target="_blank" rel="noopener noreferrer"
          aria-label={`${event.title} 구글 캘린더에서 열기`} title="구글 캘린더에서 열기">
          <Icon name="external" size={compact ? 16 : 18} />
        </IconButton>
      ) : onEdit && (
        <IconButton size="sm" variant="ghost" onClick={() => onEdit(event)}
          aria-label={`${event.title} 일정 수정`} title="일정 수정">
          <Icon name="edit" size={compact ? 16 : 18} />
        </IconButton>
      )}
    </div>
  );
}
