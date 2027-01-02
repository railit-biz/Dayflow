// 구글 일정을 화면이 쓰는 일정으로 바꾼다. 날짜는 보는 사람의 현지 날짜다.
import { toLocalYmd } from "@/lib/date";
import type { CalendarEvent } from "@/types";
import type { GoogleEvent } from "./types";

/** 색만으로 구분하지 않게 분류 자리에 적는 이름. */
export const GOOGLE_LABEL = "구글";
export const GOOGLE_COLOR = "var(--ink-3)";

const hhmm = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

/** ymd 에서 며칠 옮긴 날 */
function shiftDay(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return toLocalYmd(new Date(year, month - 1, day + days));
}

/** 시각이 있는데 여러 날에 걸친 일정은 날마다 하나씩 만든다. from~to(둘 다 포함) 밖의 일정은 버린다. */
export function toCalendarEvents(events: readonly GoogleEvent[], from: string, to: string): CalendarEvent[] {
  return events.flatMap((event): CalendarEvent[] => {
    const shared = {
      title: event.title, cat: GOOGLE_LABEL, color: GOOGLE_COLOR, googleUrl: event.url, ...(event.place && { place: event.place }),
    };
    if (event.allDay) {
      // 구글의 종일 일정은 마지막 날의 다음 날을 끝으로 준다.
      const last = shiftDay(event.end, -1);
      if (event.start > to || (last > event.start ? last : event.start) < from) return [];
      return [{ ...shared, id: `google/${event.id}`, date: event.start, allDay: true, ...(last > event.start && { endDate: last }) }];
    }

    const start = new Date(event.start);
    const end = new Date(event.end);
    const first = toLocalYmd(start);
    // 자정에 끝나는 일정은 그날까지 이어지지 않는다.
    const last = toLocalYmd(new Date(Math.max(start.getTime(), end.getTime() - 1)));
    const out: CalendarEvent[] = [];
    for (let date = first < from ? from : first; date <= to && date <= last; date = shiftDay(date, 1)) {
      const starts = date === first;
      const ends = date === last;
      const times = !starts && !ends
        ? { allDay: true }
        : { startTime: starts ? hhmm(start) : "00:00", ...(ends && end > start && { endTime: hhmm(end) }) };
      out.push({ ...shared, id: `google/${event.id}/${date}`, date, ...times });
    }
    return out;
  });
}
