import { isValidYmd } from "@/lib/date";
import type { CalendarEvent, EventDraft } from "@/types";

// 여러 날 일정. 종일 일정만 이어질 수 있고, 반복 일정과 함께 쓰지 않는다.
// 날짜는 모두 "YYYY-MM-DD" 이고 날수는 UTC 로 센다(일광 절약 시간에 하루가 밀리지 않게).

type Span = Pick<EventDraft, "date" | "endDate" | "allDay" | "repeat">;

const DAY_MS = 86_400_000;
const utc = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);

/** 저장할 끝 날짜. 하루짜리거나 이어질 수 없는 일정이면 undefined. */
export function spanEnd({ date, endDate, allDay, repeat }: Span): string | undefined {
  const single = !allDay || !date || !endDate || (repeat && repeat !== "none") || endDate <= date;
  return single ? undefined : endDate;
}

/** 일정이 이어지는 날수. 하루짜리는 1 */
export function spanDays(event: Span): number {
  const end = spanEnd(event);
  return end && event.date ? Math.round((utc(end) - utc(event.date)) / DAY_MS) + 1 : 1;
}

/** "1월 5일~7일", 달이 바뀌면 "1월 30일~2월 2일". 하루짜리는 빈 글 */
export function spanLabel(event: Span): string {
  const end = spanEnd(event);
  if (!end || !event.date) return "";
  const [[, m1, d1], [, m2, d2]] = [event.date, end].map((ymd) => ymd.split("-").map(Number));
  return `${m1}월 ${d1}일~${event.date.slice(0, 7) === end.slice(0, 7) ? "" : `${m2}월 `}${d2}일`;
}

/** 시작 날짜를 옮기면 길이를 지키도록 끝 날짜도 함께 옮긴다. */
export function moveSpanEnd(date: string, endDate: string, next: string): string {
  if (!isValidYmd(date) || !isValidYmd(endDate) || !isValidYmd(next)) return endDate;
  return new Date(utc(endDate) + utc(next) - utc(date)).toISOString().slice(0, 10);
}

/** 끝 날짜 칸의 안내. 비워 두면 하루짜리다. */
export function spanError({ date, endDate, allDay, repeat }: Span): string {
  if (!allDay || !endDate || (repeat && repeat !== "none")) return "";
  if (!isValidYmd(endDate)) return "올바른 날짜를 적어 주세요.";
  return date && endDate < date ? "끝 날짜가 시작보다 빨라요." : "";
}

/** 기간을 한 줄씩 보여 줄 때 첫 줄인지. from 은 보여 주는 기간의 첫날이다. */
export const isFirstShown = ({ event, date }: { event: CalendarEvent; date: string }, from: string) =>
  spanEnd(event) === undefined || date === (event.date > from ? event.date : from);
