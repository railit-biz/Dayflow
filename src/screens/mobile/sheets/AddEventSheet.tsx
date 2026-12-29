"use client";
import { useId } from "react";
import { useToday } from "@/hooks/useToday";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { SheetFormActions } from "@/screens/mobile/sheets/SheetFormActions";
import type { CalendarEvent } from "@/types";
import { EventFields } from "./event/EventFields";
import { useEventForm } from "./event/useEventForm";

// 일정 추가·수정 시트. 저장 → useEvents().upsert (PC EventModal EventEdit 과 같은 모양), 삭제 → remove(id).

export interface AddEventSheetProps {
  open: boolean;
  onClose: () => void;
  /** 있으면 수정 모드 */
  editing?: CalendarEvent;
  /** 새 일정의 날짜 (캘린더에서 고른 날). 없으면 오늘 */
  initialDate?: string;
  onSavedDate?: (date: string) => void;
}

export function AddEventSheet({
  open, onClose, editing, initialDate, onSavedDate,
}: AddEventSheetProps) {
  const formId = useId();
  const today = useToday();
  const form = useEventForm({ editing, initialDate, today, onClose, onSavedDate });
  const { action } = form;
  const isEdit = editing != null;

  return (
    <Sheet
      open={open}
      onClose={action.close}
      title={isEdit ? "일정 수정" : "새 일정"}
      error={action.error}
      footer={
        <SheetFormActions
          formId={formId}
          action={action}
          submitLabel={isEdit ? "저장하기" : "추가하기"}
          deleteAction={isEdit ? { message: "이 일정을 삭제할까요?", onConfirm: form.del } : undefined}
        />
      }
    >
      <EventFields
        id={formId}
        quick={isEdit ? undefined : {
          text: form.quick, onChange: form.setQuick, parsed: form.parsed, onApply: form.applyQuick,
        }}
        values={form.values}
        errors={form.errors}
        savedColor={editing?.color}
        onChange={form.change}
        onSubmit={form.submit}
      />
    </Sheet>
  );
}
