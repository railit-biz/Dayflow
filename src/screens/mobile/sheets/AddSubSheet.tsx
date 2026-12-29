"use client";
import { useId } from "react";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { SheetFormActions } from "@/screens/mobile/sheets/SheetFormActions";
import type { Subscription } from "@/types";
import { SubFields } from "./sub/SubFields";
import { useSubForm } from "./sub/useSubForm";

// 정기구독 추가·수정 시트. 저장 → useSubscriptions().upsert({ ...sub, ...변경 }), 삭제(해지) → remove(id).

export interface AddSubSheetProps {
  open: boolean;
  onClose: () => void;
  /** 있으면 수정 모드 (상태 변경·삭제 포함) */
  editing?: Subscription;
}

export function AddSubSheet({ open, onClose, editing }: AddSubSheetProps) {
  const formId = useId();
  const { action, submit, del, fields } = useSubForm(editing, onClose);
  const isEdit = editing != null;

  return (
    <Sheet
      open={open}
      onClose={action.close}
      title={isEdit ? "구독 수정" : "새 구독"}
      description={isEdit ? undefined : "정기적으로 빠져나가는 결제를 적어 둬요"}
      error={action.error}
      footer={
        <SheetFormActions
          formId={formId}
          action={action}
          submitLabel={isEdit ? "저장하기" : "추가하기"}
          deleteAction={isEdit ? { message: "목록에서 지울까요?", onConfirm: del } : undefined}
        />
      }
    >
      <SubFields id={formId} isEdit={isEdit} {...fields} onSubmit={submit} />
    </Sheet>
  );
}
