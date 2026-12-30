import { useState } from "react";
import { Modal } from "@/components/Modal";
import { useModalAction } from "@/components/ModalActions";
import form from "@/components/ModalForm.module.css";
import { useToday } from "@/hooks/useToday";
import type { EventDraft } from "@/types";
import { EventForm } from "./EventForm";
import { EventQuick } from "./EventQuick";

export interface EventModalProps {
  onClose: () => void;
  /** id 가 있으면 수정, { date } 처럼 일부만 있으면 그 값으로 새 일정, 없으면 빠른 입력 */
  editing?: EventDraft;
  onDelete?: (event: EventDraft) => Promise<unknown>;
  onSave: (event: EventDraft) => Promise<unknown>;
}

/** 빠른 일정(한 줄)과 일정 폼(추가·수정)을 오가는 모달 */
export function EventModal({ onClose, editing, onDelete, onSave }: EventModalProps) {
  // 빠른 입력에서 "자세히 입력"으로 넘어올 때 적던 내용을 들고 온다.
  const [draft, setDraft] = useState<EventDraft | null>(editing ?? null);
  // 폼에서 되돌아왔을 때 적던 한 줄이 남아 있게 한다.
  const [quickText, setQuickText] = useState("");
  const action = useModalAction(onClose);
  const today = useToday();

  const show = (next: EventDraft | null) => {
    action.clearError();
    setDraft(next);
  };

  return (
    <Modal label="일정" overlayClassName={form.fromTop} onClose={action.close}>
      {draft ? (
        <EventForm
          action={action}
          draft={draft}
          today={today}
          onDelete={onDelete}
          onSave={onSave}
          onBack={editing ? undefined : () => show(null)}
        />
      ) : (
        <EventQuick
          action={action}
          today={today}
          onSave={onSave}
          initialText={quickText}
          onDetailed={(next, text) => {
            setQuickText(text);
            show(next);
          }}
        />
      )}
    </Modal>
  );
}
