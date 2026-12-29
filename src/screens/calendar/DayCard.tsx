import { CalendarEventRow } from "@/components/CalendarEventRow";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState } from "@/components/ui";
import type { CalendarEvent } from "@/types";
import type { CalendarDay } from "./calendarMonth";
import styles from "./DayCard.module.css";

export interface DayCardProps {
  day: CalendarDay;
  onAdd: () => void;
  onEdit: (event: CalendarEvent) => void;
}

/** 고른 날의 일정 */
export function DayCard({ day, onAdd, onEdit }: DayCardProps) {
  return (
    <Card as="section" aria-labelledby="cal-day-title" className={styles.card}>
      <div>
        <h2 id="cal-day-title" className={styles.title}>{day.title}</h2>
        <p className={styles.count}>{day.today ? "오늘 · " : ""}일정 {day.events.length}개</p>
      </div>
      {day.events.length === 0 ? (
        <EmptyState compact title="일정이 없어요" description="여유로운 하루를 보내세요." />
      ) : (
        <ul className={styles.list}>
          {day.events.map(({ event, date }) => (
            <li key={`${event.id}-${date}`}>
              <CalendarEventRow event={event} onEdit={onEdit} />
            </li>
          ))}
        </ul>
      )}
      <Button block onClick={onAdd}>
        <Icon name="plus" size={16} />이 날에 일정 추가
      </Button>
    </Card>
  );
}
