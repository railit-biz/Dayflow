import { useState, type FormEvent } from "react";
import { SAVE_FAILED, type ModalAction } from "@/components/ModalActions";
import { EVENT_COLOR_PALETTE } from "@/lib/categories";
import { isValidYmd, toLocalYmd } from "@/lib/date";
import { CAT_COLOR, eventTimeError } from "@/lib/event-parse";
import { moveSpanEnd, spanEnd, spanError } from "@/lib/event-span";
import { moveEventEnd } from "@/lib/event-time";
import type { EventDraft, EventRepeat } from "@/types";

export interface UseEventFormOptions {
  action: ModalAction;
  draft: EventDraft;
  today: Date;
  onSave: (event: EventDraft) => Promise<unknown>;
}

/** 일정 폼의 입력값과 저장. 알림(alarm)은 보내는 기능이 없어 받지 않고 저장된 값을 그대로 둔다. */
export function useEventForm({ action, draft, today, onSave }: UseEventFormOptions) {
  const isExisting = draft.id != null;
  const [title, setTitle] = useState(draft.title ?? "");
  const [allDay, setAllDay] = useState(draft.allDay ?? false);
  const [cat, setCat] = useState(draft.cat ?? "업무");
  const [date, setDate] = useState(draft.date ?? toLocalYmd(today));
  const [endDate, setEndDate] = useState(draft.endDate ?? "");
  const [repeat, setRepeat] = useState<EventRepeat>(draft.repeat ?? "none");
  // 기존 일정은 원래 값 유지 — 시간 없는 일정에 14:00 이 몰래 주입되면 안 됨.
  const [startTime, setStartTime] = useState(draft.startTime ?? (isExisting ? "" : "14:00"));
  const [endTime, setEndTime] = useState(draft.endTime ?? (isExisting ? "" : "15:00"));
  const [place, setPlace] = useState(draft.place ?? "");
  const [memo, setMemo] = useState(draft.memo ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const dateValid = isValidYmd(date);
  const timeError = eventTimeError(allDay, startTime, endTime);
  const endDateError = spanError({ date, endDate, allDay, repeat });

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (confirmDelete || action.busy) return;
    setSubmitted(true);
    if (!title.trim() || !dateValid || timeError || endDateError) return;
    const updated: EventDraft = {
      ...draft,
      title: title.trim(),
      cat,
      // 분류를 바꾸지 않은 기존 일정은 원래 색을 지킨다.
      color: cat === draft.cat && draft.color ? draft.color : CAT_COLOR[cat] ?? EVENT_COLOR_PALETTE[0],
      allDay,
      date,
      endDate: spanEnd({ date, endDate, allDay, repeat }),
      repeat,
      // 종일이면 시간 무의미 — 잔존값이 "종일 · 14:00—15:00"로 새는 것 방지
      startTime: allDay || !startTime ? undefined : startTime,
      endTime: allDay || !startTime || !endTime ? undefined : endTime,
      place: place.trim() || undefined,
      memo: memo.trim() || undefined,
    };
    void action.run(() => onSave(updated), SAVE_FAILED);
  };

  return {
    isExisting,
    title, setTitle,
    titleError: submitted && !title.trim() ? "제목을 적어 주세요." : "",
    allDay, setAllDay,
    cat, setCat,
    date,
    // 시작 날짜를 바꾸면 끝 날짜도 같은 길이만큼 따라 옮긴다.
    changeDate: (next: string) => {
      setEndDate(moveSpanEnd(date, endDate, next));
      setDate(next);
    },
    // 반복 일정은 하루짜리만 된다.
    canSpan: allDay && repeat === "none",
    endDate: endDate || date, setEndDate, endDateError,
    dateError: submitted && !dateValid ? "올바른 날짜를 적어 주세요." : "",
    repeat, setRepeat,
    startTime,
    // 시작 시간을 바꾸면 끝 시간도 같은 길이만큼 따라 옮긴다.
    changeStart: (next: string) => {
      setEndTime(moveEventEnd(startTime, endTime, next));
      setStartTime(next);
    },
    startError: timeError?.field === "start" ? timeError.message : "",
    endTime, setEndTime,
    endError: timeError?.field === "end" ? timeError.message : "",
    place, setPlace,
    memo, setMemo,
    confirmDelete, setConfirmDelete,
    save,
  };
}
