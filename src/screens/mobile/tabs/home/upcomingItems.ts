import { nextBillingDate } from "@/lib/subscription-billing";
import { toLocalYmd } from "@/lib/date";
import { expandEvents } from "@/lib/event-occurrences";
import type { CalendarEvent, StickyNote, Subscription } from "@/types";

/** 오늘을 포함해 며칠 앞까지 볼지 */
const UPCOMING_DAYS = 14;
const UPCOMING_MAX = 4;

export type UpcomingItem = { key: string; date: string; title: string } & (
  | { kind: "event"; time: string; event: CalendarEvent }
  | { kind: "sub"; amount: number; sub: Subscription }
);

/** 다가오는 일 — 2주 안의 일정과 구독 결제를 날짜·시각순으로 네 개까지. */
export function upcomingItems(
  events: readonly CalendarEvent[],
  subs: readonly Subscription[],
  today: Date,
): UpcomingItem[] {
  const end = toLocalYmd(
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + UPCOMING_DAYS - 1),
  );
  const items: { sort: string; item: UpcomingItem }[] = expandEvents(events, toLocalYmd(today), end)
    .map(({ event, date }) => {
      const timed = !event.allDay && event.startTime;
      return {
        sort: `${date} ${timed || ""}`,
        item: { kind: "event", key: `e-${event.id}-${date}`, date, title: event.title, time: timed || "종일", event },
      };
    });
  for (const sub of subs) {
    const due = sub.status === "active" ? nextBillingDate(sub, today) : null;
    const date = due ? toLocalYmd(due) : "";
    if (!date || date > end) continue;
    items.push({
      sort: `${date} `,
      item: { kind: "sub", key: `s-${sub.id}`, date, title: sub.name, amount: sub.price, sub },
    });
  }
  return items
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .slice(0, UPCOMING_MAX)
    .map(({ item }) => item);
}

/** 스티커 한 줄 — 굵은 첫 줄과 그 아래 내용. 제목이 없으면 내용의 첫 줄을 제목 자리에 쓴다. */
export function stickyPreview({ title, text }: Pick<StickyNote, "title" | "text">) {
  if (title) return { title, body: text.trim() };
  const [first, ...rest] = text.trim().split("\n");
  return { title: first, body: rest.join(" ").trim() };
}
