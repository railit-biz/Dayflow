import { useMemo, useRef, useState } from "react";
import { useChecklist } from "@/data/checklist";
import { splitTasks } from "@/screens/home/checklistOrder";
import { showSaveError } from "@/screens/mobile/shared/Toast";
import type { ChecklistTask } from "@/types";

/** 모바일 홈의 할 일 — 추가·완료·삭제. PC 홈과 같은 저장 모양을 쓴다. */
export function useHomeTasks() {
  const { data, upsert, remove } = useChecklist();
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const addPending = useRef(false);
  const { pending, completed } = useMemo(() => splitTasks(data), [data]);

  const add = async () => {
    const text = draft.trim();
    if (!text || addPending.current) return;
    addPending.current = true;
    setAdding(true);
    try {
      await upsert({ text, done: false });
      setDraft((current) => (current === draft ? "" : current));
    } catch (reason) {
      showSaveError(reason);
    } finally {
      addPending.current = false;
      setAdding(false);
    }
  };

  /** 저장했으면 true. 실패하면 목록이 되돌아가고 알림을 띄운다. */
  const toggle = async (task: ChecklistTask): Promise<boolean> => {
    const done = !task.done;
    try {
      await upsert({ ...task, done, completedAt: done ? new Date().toISOString() : undefined });
      setAnnouncement(done ? `"${task.text}" 끝냈어요` : `"${task.text}" 다시 할 일로 옮겼어요`);
      return true;
    } catch (reason) {
      showSaveError(reason);
      return false;
    }
  };

  return {
    pending, completed, draft, adding, announcement,
    onDraft: setDraft, onAdd: add, onToggle: toggle,
    onRemove: (task: ChecklistTask) => remove(task.id),
  };
}
