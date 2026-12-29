import { Icon } from "./Icon";
import { Badge, IconButton } from "./ui";
import { eventColor } from "@/lib/categories";
import type { CalendarEvent } from "@/types";
import styles from "./CalendarEventRow.module.css";

interface CalendarEventRowProps {
  event: CalendarEvent;
  onEdit?: (event: CalendarEvent) => void;
  dateLabel?: string;
  upcoming?: boolean;
  compact?: boolean;
}

export function CalendarEventRow({ event, onEdit, dateLabel, upcoming, compact }: CalendarEventRowProps) {
  const time = event.allDay ? "종일" : event.startTime
    ? [event.startTime, event.endTime].filter(Boolean).join("–")
    : "시간 미정";
  const repeat = event.repeat && event.repeat !== "none" ? `${event.repeat} 반복` : "";
  return (
    <div className={styles.row}>
      <span aria-hidden="true" className={styles.marker} style={{ background: eventColor(event) }} />
      <div className={styles.body}>
        <div className={styles.meta}>{[dateLabel, time, repeat, event.cat].filter(Boolean).join(" · ")}</div>
        <div className={styles.title}>{event.title}</div>
        {!compact && event.place && <div className={styles.place}>{event.place}</div>}
      </div>
      {upcoming && <Badge tone="highlight">곧</Badge>}
      {onEdit && (
        <IconButton size="sm" variant="ghost" onClick={() => onEdit(event)}
          aria-label={`${event.title} 일정 수정`} title="일정 수정">
          <Icon name="edit" size={16} />
        </IconButton>
      )}
    </div>
  );
}
