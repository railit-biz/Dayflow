import { useMemo } from "react";
import { GoogleCalendarNotice } from "@/components/GoogleCalendarNotice";
import { useEvents } from "@/data/events";
import { useGoogleMonth } from "@/data/useGoogleCalendar";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import type { CalendarEvent } from "@/types";
import { DayEvents } from "./calendar/DayEvents";
import { MonthCard } from "./calendar/MonthCard";
import { monthEvents } from "./calendar/monthEvents";
import styles from "./Calendar.module.css";

export interface MobileCalendarProps {
  /** 고른 날 (YYYY-MM-DD). 보이는 달도 이 날짜의 달. */
  date: string;
  onDateChange: (date: string) => void;
  onAddEvent: (date: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

/** 모바일 캘린더 탭 — 월 달력 + 고른 날의 일정 목록. */
export const MobileCalendar = ({ date, onDateChange, onAddEvent, onEditEvent }: MobileCalendarProps) => {
  const { data, status } = useEvents();
  const today = toLocalYmd(useToday());
  const month = date.slice(0, 7);
  const google = useGoogleMonth(`${month}-01`);
  const events = useMemo(() => monthEvents([...data, ...google.events], `${month}-01`), [data, google.events, month]);

  return (
    <div className={styles.wrap}>
      <GoogleCalendarNotice problem={google.problem} onRetry={google.retry} />
      <MonthCard date={date} today={today} events={events} onDateChange={onDateChange} />
      <DayEvents
        date={date}
        today={today}
        events={events.get(date) ?? []}
        status={status}
        onAddEvent={onAddEvent}
        onEditEvent={onEditEvent}
      />
    </div>
  );
};
