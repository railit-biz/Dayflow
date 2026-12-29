import { useToday } from "@/hooks/useToday";
import type { CalendarEvent, EventDraft } from "@/types";
import { CalendarView } from "./CalendarView";
import { useCalendar } from "./useCalendar";

export interface CalendarPageProps {
  /** 일정 추가 모달. draft 가 없으면 빠른 일정, { date } 가 있으면 그 날짜로 시작 */
  onAdd: (draft?: EventDraft) => void;
  /** 기존 일정 수정 모달 */
  onEditEvent: (event: CalendarEvent) => void;
}

export function CalendarPage(props: CalendarPageProps) {
  return <CalendarView {...props} {...useCalendar(useToday())} />;
}
