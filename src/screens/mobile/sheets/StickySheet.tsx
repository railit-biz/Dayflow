"use client";
import { useId } from "react";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { SheetFormActions } from "@/screens/mobile/sheets/SheetFormActions";
import type { StickyNote } from "@/types";
import { StickyFields } from "./sticky/StickyFields";
import { useStickyForm } from "./sticky/useStickyForm";

// 스티커 메모 붙이기·고치기·떼기 (PC 홈 StickyNotes 와 같은 모양).

export interface StickySheetProps {
  open: boolean;
  onClose: () => void;
  /** 있으면 고치기 모드 */
  editing?: StickyNote;
}

export function StickySheet({ open, onClose, editing }: StickySheetProps) {
  const formId = useId();
  const { action, submit, del, fields } = useStickyForm(editing, onClose);
  const isEdit = editing != null;

  return (
    <Sheet
      open={open}
      onClose={action.close}
      title={isEdit ? "스티커 고치기" : "새 스티커"}
      error={action.error}
      footer={
        <SheetFormActions
          formId={formId}
          action={action}
          submitLabel={isEdit ? "저장하기" : "붙이기"}
          deleteAction={
            isEdit ? { message: "이 스티커를 뗄까요?", label: "떼기", onConfirm: del } : undefined
          }
        />
      }
    >
      <StickyFields id={formId} {...fields} onSubmit={submit} />
    </Sheet>
  );
}
