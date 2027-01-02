import { DOW, toLocalYmd } from "@/lib/date";
import { expandEvents, type EventOccurrence } from "@/lib/event-occurrences";
import { isFirstShown, spanEnd } from "@/lib/event-span";
import type { CalendarEvent, EventDraft } from "@/types";
import { monthGrid } from "./monthGrid";

// 캘린더 화면의 계산. 날짜는 모두 "YYYY-MM-DD" 현지 날짜이고, 오늘은 인자로 받는다.

/** 날짜 칸에 제목을 보여 줄 일정 수 */
const MAX_CELL_EVENTS = 3;

export interface CalendarCell {
  date: string;
  day: number;
  /** 0(일) ~ 6(토) */
  dow: number;
  /** 앞뒤 달 칸 */
  muted: boolean;
  today: boolean;
  selected: boolean;
  /** 칸에 보여 줄 일정. 넘친 개수는 more */
  events: EventOccurrence[];
  more: number;
  /** 낭독용 이름 — "12월 17일 오늘, 일정 2개: 업무 팀 회의, 개인 저녁 약속" */
  label: string;
}

export interface CalendarDay {
  date: string;
  /** "12월 24일 목요일" */
  title: string;
  today: boolean;
  events: EventOccurrence[];
}

export interface CalendarMonth {
  /** "2026년 12월" */
  title: string;
  month: number;
  /** 이 달의 일정 수. 반복 일정은 펼쳐서, 여러 날 일정은 하나로 센다. */
  total: number;
  cells: CalendarCell[];
  day: CalendarDay;
}

function parts(ymd: string): [year: number, month: number, day: number] {
  const [year, month, day] = ymd.split("-").map(Number);
  return [year, month - 1, day];
}

/** 고른 날이 든 달의 칸과 그날의 일정 */
export function calendarMonth(
  events: readonly CalendarEvent[],
  selected: string,
  today: string,
): CalendarMonth {
  const [year, month, selectedDay] = parts(selected);
  const first = toLocalYmd(new Date(year, month, 1));
  const occurrences = expandEvents(
    events,
    first,
    toLocalYmd(new Date(year, month + 1, 0)),
  );
  const byDate = new Map<string, EventOccurrence[]>();
  for (const item of occurrences) {
    const list = byDate.get(item.date);
    if (list) list.push(item);
    else byDate.set(item.date, [item]);
  }

  const cells = monthGrid(year, month).map(({ d, date, muted }, i): CalendarCell => {
    const ymd = toLocalYmd(date);
    const all = byDate.get(ymd) ?? [];
    const shown = all.slice(0, MAX_CELL_EVENTS);
    const isToday = ymd === today;
    return {
      date: ymd,
      day: d,
      dow: i % 7,
      muted,
      today: isToday,
      selected: ymd === selected,
      events: shown,
      more: all.length - shown.length,
      label: `${date.getMonth() + 1}월 ${d}일${isToday ? " 오늘" : ""}` +
        (all.length > 0
          ? `, 일정 ${all.length}개: ${shown.map(({ event }) => [event.cat, event.title].filter(Boolean).join(" ")).join(", ")}`
          : ""),
    };
  });

  return {
    title: `${year}년 ${month + 1}월`,
    month: month + 1,
    total: occurrences.filter((item) => isFirstShown(item, first)).length,
    cells,
    day: {
      date: selected,
      title: `${month + 1}월 ${selectedDay}일 ${DOW[new Date(year, month, selectedDay).getDay()]}요일`,
      today: selected === today,
      events: byDate.get(selected) ?? [],
    },
  };
}

/** 달을 옮겼을 때 고를 날. 오늘이 든 달이면 오늘, 아니면 1일 */
export function moveMonth(selected: string, offset: number, today: string): string {
  const [year, month] = parts(selected);
  const first = toLocalYmd(new Date(year, month + offset, 1));
  return first.slice(0, 7) === today.slice(0, 7) ? today : first;
}

/** 칸에 적을 시각. 여러 날 일정은 언제까지인지 적는다 — "종일 ~7일" */
export function cellTime(event: Pick<EventDraft, "date" | "endDate" | "repeat" | "allDay" | "startTime">): string {
  const last = spanEnd(event);
  if (last && event.date) return `종일 ~${last.slice(0, 7) === event.date.slice(0, 7) ? "" : `${Number(last.slice(5, 7))}월 `}${Number(last.slice(8))}일`;
  return event.allDay ? "종일" : event.startTime || "시간 미정";
}
