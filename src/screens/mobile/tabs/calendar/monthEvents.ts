import { eventColor } from "@/lib/categories";
import { DOW, toLocalYmd } from "@/lib/date";
import { expandEvents } from "@/lib/event-occurrences";
import { spanLabel } from "@/lib/event-span";
import type { CalendarEvent } from "@/types";

// 날짜는 모두 "YYYY-MM-DD" 현지 날짜 문자열이다.

const MAX_DOTS = 3;

function parts(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month: month - 1, day };
}

/** 그 달의 일정을 날짜별로 묶는다. 반복 일정은 발생일마다 한 번씩, 하루 안에서는 종일 → 시각순. */
export function monthEvents(events: readonly CalendarEvent[], date: string): Map<string, CalendarEvent[]> {
  const { year, month } = parts(date);
  const byDay = new Map<string, CalendarEvent[]>();
  const from = toLocalYmd(new Date(year, month, 1));
  const to = toLocalYmd(new Date(year, month + 1, 0));
  for (const occurrence of expandEvents(events, from, to)) {
    const list = byDay.get(occurrence.date);
    if (list) list.push(occurrence.event);
    else byDay.set(occurrence.date, [occurrence.event]);
  }
  return byDay;
}

/** 달을 옮겼을 때 고를 날 — 그 달 1일, 이번 달이면 오늘. */
export function moveMonth(date: string, offset: number, today: string): string {
  const { year, month } = parts(date);
  const first = toLocalYmd(new Date(year, month + offset, 1));
  return first.slice(0, 7) === today.slice(0, 7) ? today : first;
}

/** 날짜 칸의 점 색. 같은 분류는 하나로 모으고 세 개까지만 보여 준다. */
export const dotColors = (events: readonly CalendarEvent[]): string[] =>
  [...new Set(events.map(eventColor))].slice(0, MAX_DOTS);

/** 일정 제목 아래 줄 — "업무 · 온라인 · 매주 반복", 여러 날이면 기간이 앞에 온다 */
export const eventDetail = (event: CalendarEvent): string => {
  const { cat, place, repeat } = event;
  return [spanLabel(event), cat, place, repeat && repeat !== "none" ? `${repeat} 반복` : ""].filter(Boolean).join(" · ");
};

/** 고른 날 제목 옆 글 — "수요일 · 오늘 · 2건" */
export function daySummary(date: string, today: string, count: number): string {
  const { year, month, day } = parts(date);
  const dow = DOW[new Date(year, month, day).getDay()];
  return [`${dow}요일`, date === today && "오늘", count > 0 && `${count}건`].filter(Boolean).join(" · ");
}
