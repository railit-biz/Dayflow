import { daysBetween } from "@/lib/home-budget";
import { DOW, toLocalYmd } from "@/lib/date";
import { expandEvents } from "@/lib/event-occurrences";
import { nextBillingDate } from "@/lib/subscription-billing";
import type { CalendarEvent, Subscription } from "@/types";

const WINDOW_DAYS = 14;
const MAX_ROWS = 6;

export type UpcomingItem =
  | { kind: "event"; key: string; date: Date; event: CalendarEvent }
  | { kind: "sub"; key: string; date: Date; sub: Subscription }
  | { kind: "payday"; key: string; date: Date; amount: number };

export interface UpcomingSource {
  events: readonly CalendarEvent[];
  subs: readonly Subscription[];
  /** 다음 급여일. 급여일을 모르면 null (줄을 만들지 않는다) */
  nextPayday: Date | null;
  /** 다음 급여 예상 금액. 모르면 0 */
  payAmount: number;
  today: Date;
}

export interface UpcomingGroup {
  /** "YYYY-MM-DD" */
  key: string;
  label: string;
  items: UpcomingItem[];
}

function parseYmd(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function dayLabel(date: Date, today: Date): string {
  const base = `${date.getDate()}일 ${DOW[date.getDay()]}`;
  const diff = daysBetween(today, date);
  if (diff === 0) return `오늘 · ${base}`;
  if (diff === 1) return `내일 · ${base}`;
  if (date.getMonth() !== today.getMonth())
    return `${date.getMonth() + 1}월 ${base}`;
  return base;
}

const RANK = { payday: 0, sub: 1, event: 2 };
const timeOf = (item: UpcomingItem) => (item.kind === "event" ? (item.event.startTime ?? "") : "");

/**
 * PC·모바일 홈이 함께 쓴다. 오늘부터 14일 동안의 일정·구독 결제와 다음 급여일을 날짜순으로 최대 6줄.
 * 같은 날은 입금, 결제, 일정(시간순) 차례다.
 */
export function upcomingItems({ events, subs, nextPayday, payAmount, today }: UpcomingSource): UpcomingItem[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const lastDay = new Date(start.getFullYear(), start.getMonth(), start.getDate() + WINDOW_DAYS - 1);

  // 반복 일정은 이 기간 안의 발생일로 펼친다.
  const items: UpcomingItem[] = expandEvents(events, toLocalYmd(start), toLocalYmd(lastDay)).map(
    ({ event, date }) => ({ kind: "event", key: `e-${event.id}-${date}`, date: parseYmd(date), event }),
  );
  for (const sub of subs) {
    const due = sub.status === "active" ? nextBillingDate(sub, start) : null;
    if (due && due <= lastDay) items.push({ kind: "sub", key: `s-${sub.id}`, date: due, sub });
  }
  if (nextPayday) items.push({ kind: "payday", key: "payday", date: nextPayday, amount: payAmount });

  return items
    .sort((a, b) =>
      a.date.getTime() - b.date.getTime() || RANK[a.kind] - RANK[b.kind] || timeOf(a).localeCompare(timeOf(b)))
    .slice(0, MAX_ROWS);
}

/** PC 홈은 날짜별로 묶어 보여 준다. */
export function groupUpcoming(items: readonly UpcomingItem[], today: Date): UpcomingGroup[] {
  const groups: UpcomingGroup[] = [];
  for (const item of items) {
    const key = toLocalYmd(item.date);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: dayLabel(item.date, today), items: [item] });
  }
  return groups;
}
