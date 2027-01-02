import { toLocalYm, toLocalYmd } from "@/lib/date";
import { expandEvents, type EventOccurrence } from "@/lib/event-occurrences";
import { monthGrid } from "@/screens/calendar/monthGrid";
import { isFirstShown } from "@/lib/event-span";
import type { CalendarEvent } from "@/types";

/** 고른 날짜가 없을 때 미리 보여 주는 일정 수와 찾는 기간 */
const UPCOMING_COUNT = 2;
const UPCOMING_DAYS = 60;

export interface MiniDay {
  /** "YYYY-MM-DD" */
  date: string;
  day: number;
  /** 앞뒤 달 칸 */
  muted: boolean;
  isToday: boolean;
  hasEvent: boolean;
}

export interface MiniMonth {
  year: number;
  month: number;
  today: string;
  days: MiniDay[];
  /** 이번 달 일정(반복 일정은 발생일마다) */
  events: EventOccurrence[];
  /** 오늘부터 가까운 일정 */
  upcoming: EventOccurrence[];
}

export function miniMonth(events: readonly CalendarEvent[], today: Date): MiniMonth {
  const year = today.getFullYear();
  const month = today.getMonth();
  const todayKey = toLocalYmd(today);
  const list = [...events];
  const inMonth = expandEvents(list, `${toLocalYm(today)}-01`, toLocalYmd(new Date(year, month + 1, 0)));
  const busy = new Set(inMonth.map((o) => o.date));
  return {
    year,
    month: month + 1,
    today: todayKey,
    days: monthGrid(year, month).map(({ d, date, muted }) => {
      const key = toLocalYmd(date);
      return { date: key, day: d, muted, isToday: key === todayKey, hasEvent: busy.has(key) };
    }),
    events: inMonth,
    upcoming: expandEvents(list, todayKey, toLocalYmd(new Date(year, month, today.getDate() + UPCOMING_DAYS)))
      .filter((item) => isFirstShown(item, todayKey))
      .slice(0, UPCOMING_COUNT),
  };
}
