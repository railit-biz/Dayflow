import { GoogleCalendarNotice } from "@/components/GoogleCalendarNotice";
import { Icon } from "@/components/Icon";
import { Button, PageHeader } from "@/components/ui";
import type { GoogleEvents } from "@/data/useGoogleCalendar";
import type { CalendarEvent, EventDraft } from "@/types";
import type { CalendarMonth } from "./calendarMonth";
import { DayCard } from "./DayCard";
import { MonthCard } from "./MonthCard";
import { MonthNavigation } from "./MonthNavigation";
import styles from "./CalendarPage.module.css";

export interface CalendarViewProps {
  month: CalendarMonth;
  google: Pick<GoogleEvents, "connected" | "problem" | "retry">;
  onSelect: (date: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onAdd: (draft?: EventDraft) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

export function CalendarView({
  month, google, onSelect, onPrevious, onNext, onToday, onAdd, onEditEvent,
}: CalendarViewProps) {
  return (
    <div data-screen-label="03 캘린더">
      <PageHeader
        className={styles.head}
        title="캘린더"
        actions={
          <Button variant="primary" onClick={() => onAdd()}>
            <Icon name="plus" size={16} />
            일정 추가
          </Button>
        }
      >
        <MonthNavigation label={month.title} onPrevious={onPrevious} onNext={onNext} onToday={onToday} />
        <span className={styles.count}>{month.month}월 일정 {month.total}개</span>
      </PageHeader>

      <div className={styles.body}>
        <GoogleCalendarNotice problem={google.problem} onRetry={google.retry} className={styles.notice} />
        <div className={styles.layout}>
          <MonthCard title={month.title} cells={month.cells} google={google.connected} onSelect={onSelect}
            onRange={({ from, to }) => onAdd({ date: from, endDate: to, allDay: true })} />
          <DayCard day={month.day} onAdd={() => onAdd({ date: month.day.date })} onEdit={onEditEvent} />
        </div>
      </div>
    </div>
  );
}
