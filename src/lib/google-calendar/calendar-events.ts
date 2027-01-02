// 구글 일정을 화면이 쓰는 일정으로 바꾼다. 날짜는 보는 사람의 현지 날짜다.
import { toLocalYmd } from "@/lib/date";
import type { CalendarEvent } from "@/types";
import type { GoogleEvent } from "./types";

/** 색만으로 구분하지 않게 분류 자리에 적는 이름. */
export const GOOGLE_LABEL = "구글";
export const GOOGLE_COLOR = "var(--ink-3)";

const hhmm = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

function nextDay(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return toLocalYmd(new Date(year, month - 1, day + 1));
}

/** 여러 날에 걸친 일정은 날마다 하나씩 만든다. from~to(둘 다 포함) 밖의 날은 버린다. */
export function toCalendarEvents(events: readonly GoogleEvent[], from: string, to: string): CalendarEvent[] {
  return events.flatMap((event) => {
    const start = new Date(event.start);
    const end = new Date(event.end);
    const first = event.allDay ? event.start : toLocalYmd(start);
    // 종일의 끝은 다음 날이고, 자정에 끝나는 일정은 그날까지 이어지지 않는다. 길이가 없는 일정은 시작한 날에 둔다.
    const until = event.allDay ? event.end : toLocalYmd(new Date(Math.max(start.getTime(), end.getTime() - 1)));
    const covers = (date: string) => (event.allDay ? date < until : date <= until);

    const out: CalendarEvent[] = [];
    for (let date = first < from ? from : first; date <= to && (date === first || covers(date)); date = nextDay(date)) {
      const starts = date === first;
      const ends = date === until;
      const times = event.allDay || (!starts && !ends)
        ? { allDay: true }
        : { startTime: starts ? hhmm(start) : "00:00", ...(ends && end > start && { endTime: hhmm(end) }) };
      out.push({
        id: `google/${event.id}/${date}`, title: event.title, date, ...times,
        cat: GOOGLE_LABEL, color: GOOGLE_COLOR, googleUrl: event.url, ...(event.place && { place: event.place }),
      });
    }
    return out;
  });
}
