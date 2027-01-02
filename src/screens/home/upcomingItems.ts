import { nextBillingDate } from "@/lib/subscription-billing";
import { toLocalYmd } from "@/lib/date";
import { upcomingDayLabel } from "@/lib/day-label";
import { expandEvents } from "@/lib/event-occurrences";
import { isFirstShown, spanDays } from "@/lib/event-span";
import type { CalendarEvent, Subscription } from "@/types";

export const WINDOW_DAYS = 14;
const MAX_ROWS = 6;

type Source =
  | { kind: "event"; event: CalendarEvent }
  | { kind: "sub"; sub: Subscription }
  | { kind: "payday"; amount: number };

export type UpcomingItem = Source & {
  key: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "오늘" / "내일" / "25일 금" / "1.2 토" */
  dayLabel: string;
  /** 같은 날의 첫 줄. 아니면 날짜를 화면에 다시 적지 않는다. */
  firstOfDay: boolean;
};

export interface UpcomingSource {
  events: readonly CalendarEvent[];
  subs: readonly Subscription[];
  /** 다음 급여일. 급여일을 모르면 null (줄을 만들지 않는다) */
  nextPayday: Date | null;
  /** 다음 급여 예상 금액. 모르면 0 */
  payAmount: number;
  today: Date;
}

/** 줄 끝의 시각 — "14:00" / "종일" / "3일간" */
export function eventTimeLabel(event: CalendarEvent): string {
  const days = spanDays(event);
  return days > 1 ? `${days}일간` : (!event.allDay && event.startTime) || "종일";
}

const RANK = { payday: 0, sub: 1, event: 2 };
const timeOf = (item: Source) => (item.kind === "event" && !item.event.allDay ? (item.event.startTime ?? "") : "");

/** PC·모바일 홈이 함께 쓴다. 오늘부터 14일 동안의 일정·구독 결제와 다음 급여일을 날짜순으로 최대 6줄. 같은 날은 입금, 결제, 일정(시간순) 차례다. */
export function upcomingItems({ events, subs, nextPayday, payAmount, today }: UpcomingSource): UpcomingItem[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = toLocalYmd(start);
  const lastKey = toLocalYmd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + WINDOW_DAYS - 1));

  const items: (Source & { key: string; date: string })[] = expandEvents([...events], todayKey, lastKey)
    // 여러 날 일정은 처음 나오는 날에 한 줄만 둔다.
    .filter((item) => isFirstShown(item, todayKey))
    .map(({ event, date }) => ({ kind: "event", key: `e-${event.id}-${date}`, date, event }));
  for (const sub of subs) {
    const due = sub.status === "active" ? nextBillingDate(sub, start) : null;
    const date = due && toLocalYmd(due);
    if (date && date <= lastKey) items.push({ kind: "sub", key: `s-${sub.id}`, date, sub });
  }
  if (nextPayday) items.push({ kind: "payday", key: "payday", date: toLocalYmd(nextPayday), amount: payAmount });

  items.sort((a, b) =>
    a.date.localeCompare(b.date) || RANK[a.kind] - RANK[b.kind] || timeOf(a).localeCompare(timeOf(b)));
  return items.slice(0, MAX_ROWS).map((item, i, rows) => ({
    ...item,
    dayLabel: upcomingDayLabel(item.date, todayKey),
    firstOfDay: item.date !== rows[i - 1]?.date,
  }));
}
