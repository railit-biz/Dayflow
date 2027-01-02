import { useState, type FormEvent } from "react";
import { useEvents } from "@/data/events";
import { toLocalYmd } from "@/lib/date";
import { parseEvent } from "@/lib/event-parse";
import { moveSpanEnd } from "@/lib/event-span";
import { moveEventEnd } from "@/lib/event-time";
import { DELETE_FAILED, SAVE_FAILED, useChanged, useSheetAction } from "@/screens/mobile/sheets/useSheetAction";
import type { CalendarEvent } from "@/types";
import {
  eventDraft, eventErrors, initialEventValues, parsedEventValues, type EventErrors, type EventValues,
} from "./eventForm";

interface UseEventFormOptions {
  editing?: CalendarEvent;
  /** 새 일정의 날짜. 없으면 오늘 */
  initialDate?: string;
  today: Date;
  onClose: () => void;
  onSavedDate?: (date: string) => void;
}

/** 일정 시트의 상태와 저장. 새 일정은 id 를 넘기지 않는다(데이터 소스가 발급). */
export function useEventForm({ editing, initialDate, today, onClose, onSavedDate }: UseEventFormOptions) {
  const { upsert, remove } = useEvents();
  const [quick, setQuick] = useState("");
  const [values, setValues] = useState(() => initialEventValues(editing, initialDate ?? toLocalYmd(today)));
  const [errors, setErrors] = useState<EventErrors>({});
  const changed = useChanged([quick.trim(), values]);
  const action = useSheetAction(onClose, changed && "저장하지 않은 일정 내용을 지울까요?");

  // 빠른 입력 — PC EventModal 과 같은 자연어 파서로 아래 칸을 채운다.
  const parsed = quick.trim() ? parseEvent(quick, today) : null;

  const change = (patch: Partial<EventValues>) => {
    setValues((prev) => ({
      ...prev,
      ...patch,
      // 시작을 옮기면 길이를 지키도록 끝도 함께 옮긴다. 날짜와 시각 모두 그렇다.
      ...(patch.date === undefined ? {} : { endDate: moveSpanEnd(prev.date, prev.endDate, patch.date) }),
      ...(patch.start === undefined ? {} : { end: moveEventEnd(prev.start, prev.end, patch.start) }),
    }));
    // 고친 칸의 오류만 지운다. 시작·끝·종일은 서로 얽혀 있어 함께 지운다.
    const time = "start" in patch || "end" in patch || "allDay" in patch;
    setErrors((prev) => ({
      title: "title" in patch ? undefined : prev.title,
      date: "date" in patch ? undefined : prev.date,
      endDate: "date" in patch || "endDate" in patch || "allDay" in patch || "repeat" in patch ? undefined : prev.endDate,
      start: time ? undefined : prev.start,
      end: time ? undefined : prev.end,
    }));
  };

  const applyQuick = () => {
    if (!parsed || parsed.error) return;
    setValues((prev) => ({ ...prev, ...parsedEventValues(parsed) }));
    setQuick("");
    setErrors({});
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = eventErrors(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    void action.run(
      () => upsert(eventDraft(values, editing)),
      editing ? "일정을 저장했어요" : "일정을 추가했어요",
      SAVE_FAILED,
      () => onSavedDate?.(values.date),
    );
  };

  const del = () => {
    if (!editing) return;
    void action.runDelete(() => remove(editing.id), "일정을 삭제했어요", DELETE_FAILED);
  };

  return { quick, setQuick, parsed, applyQuick, values, change, errors, submit, del, action };
}
