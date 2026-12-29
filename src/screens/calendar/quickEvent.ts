import { toLocalYmd } from "@/lib/date";
import { CAT_COLOR, eventFormTimes, fmtDate, fmtTime, parseEvent, type ParsedEvent } from "@/lib/event-parse";
import type { EventDraft } from "@/types";

/** 예시와 그 말이 가리키는 날. 설명이 해석과 같은지는 tests/quick-event.test.ts 가 확인한다. */
export const QUICK_EXAMPLES = [
  { text: "내일 오후 3시 팀 스탠드업", when: "내일" },
  { text: "월요일 10시 디자인 리뷰", when: "돌아오는 월요일" },
  { text: "금요일 오후 7시 저녁 약속", when: "돌아오는 금요일" },
] as const;

export function parseQuick(text: string, today: Date): ParsedEvent | null {
  return text.trim() ? parseEvent(text, today) : null;
}

/** 해석한 한 줄을 일정으로. 색은 고르는 단계가 없어 분류를 따른다. */
export function quickDraft(parsed: ParsedEvent): EventDraft {
  return {
    title: parsed.title,
    date: parsed.error ? "" : toLocalYmd(parsed.date),
    startTime: parsed.allDay ? undefined : eventFormTimes(parsed).startTime,
    allDay: parsed.allDay || undefined,
    repeat: parsed.repeat !== "none" ? parsed.repeat : undefined,
    cat: parsed.cat,
    color: CAT_COLOR[parsed.cat],
  };
}

/** 자세히 입력으로 넘길 값. 끝 시간은 시작 1시간 뒤로 잡아 준다. */
export function quickFormDraft(parsed: ParsedEvent | null, text: string): EventDraft {
  return parsed
    ? { ...quickDraft(parsed), endTime: eventFormTimes(parsed).endTime }
    : { title: text.trim() };
}

/** "12월 24일 (목) · 오후 3:00 · 매주 반복" */
export function quickWhen({ date, hour, min, allDay, repeat }: ParsedEvent): string {
  return [fmtDate(date), allDay ? "종일" : fmtTime(hour, min), repeat !== "none" && `${repeat} 반복`]
    .filter(Boolean)
    .join(" · ");
}
