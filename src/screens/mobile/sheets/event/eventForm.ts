import { EVENT_CATEGORIES } from "@/lib/categories";
import { isValidYmd, toLocalYmd } from "@/lib/date";
import { CAT_COLOR, eventFormTimes, eventTimeError, type ParsedEvent } from "@/lib/event-parse";
import { spanEnd, spanError } from "@/lib/event-span";
import type { CalendarEvent, EventDraft, EventRepeat } from "@/types";

// 일정 폼의 계산. 값의 모양은 PC EventModal 이 저장하는 것과 같다.

export interface EventValues {
  title: string;
  date: string;
  /** 종일 일정의 마지막 날. 비면 하루짜리 */
  endDate: string;
  allDay: boolean;
  start: string;
  end: string;
  cat: string;
  repeat: EventRepeat;
  place: string;
  memo: string;
}

export interface EventErrors {
  title?: string;
  date?: string;
  endDate?: string;
  start?: string;
  end?: string;
}

export function initialEventValues(editing: CalendarEvent | undefined, date: string): EventValues {
  return {
    title: editing?.title ?? "",
    date: editing?.date ?? date,
    endDate: editing?.endDate ?? "",
    allDay: editing?.allDay ?? false,
    start: editing ? (editing.startTime ?? "") : "10:00",
    end: editing ? (editing.endTime ?? "") : "11:00",
    cat: editing?.cat ?? "업무",
    repeat: editing?.repeat ?? "none",
    place: editing?.place ?? "",
    memo: editing?.memo ?? "",
  };
}

/** 한 줄에서 읽은 값. 장소와 메모는 읽지 않으므로 적어 둔 값이 남는다. */
export function parsedEventValues(parsed: ParsedEvent): Omit<EventValues, "place" | "memo"> {
  const { startTime, endTime } = eventFormTimes(parsed);
  return {
    title: parsed.title,
    date: toLocalYmd(parsed.date),
    endDate: "",
    allDay: parsed.allDay,
    start: startTime,
    end: endTime,
    cat: parsed.cat,
    repeat: parsed.repeat,
  };
}

export function eventErrors({ title, date, endDate, allDay, start, end, repeat }: EventValues): EventErrors {
  const span = spanError({ date, endDate, allDay, repeat });
  const time = eventTimeError(allDay, start, end);
  return {
    ...(title.trim() ? {} : { title: "제목을 적어 주세요" }),
    ...(isValidYmd(date) ? {} : { date: "날짜를 골라 주세요" }),
    ...(span ? { endDate: span } : {}),
    ...(time ? { [time.field]: time.message } : {}),
  };
}

export function eventDraft(values: EventValues, editing?: CalendarEvent): EventDraft {
  const { title, date, endDate, allDay, start, end, cat, repeat, place, memo } = values;
  return {
    ...editing,
    title: title.trim(),
    date,
    endDate: spanEnd({ date, endDate, allDay, repeat }),
    allDay,
    // 종일이면 시간 무의미 — 남은 값이 저장되지 않게 비운다.
    startTime: allDay || !start ? undefined : start,
    endTime: allDay || !start || !end ? undefined : end,
    cat,
    // 분류를 바꾸지 않았으면 원래 색을 지킨다.
    color: editing?.color && editing.cat === cat ? editing.color : CAT_COLOR[cat] ?? editing?.color,
    repeat,
    place: place.trim() || undefined,
    memo: memo.trim() || undefined,
  };
}

/** 예전 분류로 저장된 일정도 분류를 잃지 않게 목록 앞에 붙인다. */
export const eventCategories = (cat: string): readonly string[] =>
  EVENT_CATEGORIES.includes(cat) ? EVENT_CATEGORIES : [cat, ...EVENT_CATEGORIES];
