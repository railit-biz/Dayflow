import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useChecklist } from "@/data/checklist";
import { saveFailure } from "@/data/source/save-error";
import { DELETE_FAILED, SAVE_FAILED } from "@/hooks/useFormAction";
import type { ChecklistTask } from "@/types";
import { neighborTask, splitTasks, taskInHash } from "./checklistOrder";
import { keepFocus } from "./keepFocus";

/** 주소의 # 가 이 할 일들을 가리키면 지운다. 남아 있으면 검색에서 다시 골라도 이동한 것으로 알아채지 못한다. */
const clearTaskHash = (tasks: ChecklistTask[]) => {
  if (!taskInHash(window.location.hash, tasks)) return;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
};

const rowOf = (task: ChecklistTask) => document.getElementById(`todo-${task.id}`);

/**
 * 홈 "오늘 할 일" 의 상태와 저장. 개수 제한은 두지 않는다. 모바일 홈과 데이터 계층에는 제한이 없어서,
 * PC 에만 상한을 두면 이미 있는 할 일이 상한보다 많을 때 안내가 어긋났다.
 */
export function useChecklistPanel() {
  const { data: tasks, upsert, remove } = useChecklist();
  const { pending, completed } = useMemo(() => splitTasks(tasks), [tasks]);
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const writing = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const completedRef = useRef<HTMLButtonElement>(null);

  const run = async (work: () => Promise<unknown>, failure: string, onSuccess?: () => void) => {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError("");
    setAnnouncement("");
    try {
      await work();
      onSuccess?.();
    } catch (reason) {
      setError(saveFailure(reason, failure));
    } finally {
      writing.current = false;
      setSaving(false);
    }
  };

  // ---- 포커스: 체크하거나 지우면 행이 다른 묶음으로 가거나 사라진다. 목록이 바뀐 바로 그때 옮긴다. ----
  const moveFocus = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    moveFocus.current?.();
    moveFocus.current = undefined;
  }, [tasks]);
  /** next 의 체크 칸으로, 없으면 "완료 N개" 버튼, 그것도 없으면 입력칸으로 보낸다. */
  const focusAfter = (task: ChecklistTask, next: ChecklistTask | undefined) => {
    moveFocus.current = keepFocus(rowOf(task), () =>
      (next && rowOf(next)?.querySelector("input")) ?? completedRef.current ?? inputRef.current);
  };

  const onToggle = (task: ChecklistTask) => {
    if (writing.current) return;
    const done = !task.done;
    if (done) clearTaskHash([task]);
    // 되돌린 항목은 옮겨 간 자리에서 이어서 조작하게 둔다.
    focusAfter(task, done ? neighborTask(pending, task.id) : task);
    void run(() => upsert({ ...task, done, completedAt: done ? new Date().toISOString() : undefined }), SAVE_FAILED, () =>
      setAnnouncement(done ? `"${task.text}" 끝냈어요` : `"${task.text}" 다시 할 일로 옮겼어요`));
  };

  const onRemove = (task: ChecklistTask) => {
    if (writing.current) return;
    focusAfter(task, neighborTask(task.done ? completed : pending, task.id));
    void run(() => remove(task.id), DELETE_FAILED, () => setAnnouncement(`"${task.text}" 삭제했어요`));
  };

  const onAdd = () => {
    const text = input.trim();
    if (!text) return;
    void run(async () => {
      await upsert({ text, done: false, time: "지금" });
      setInput((current) => current.trim() === text ? "" : current);
    }, SAVE_FAILED, () => {
      // 추가 버튼으로 저장하면 버튼이 비활성이 되므로 이어서 적을 수 있게 입력으로 돌려준다.
      const active = document.activeElement;
      const form = inputRef.current?.form;
      if (!active || active === document.body || form?.contains(active)) inputRef.current?.focus();
    });
  };

  // ---- 완료 묶음: 접어 두고 저장하지 않는다. 검색에서 완료한 일을 고르면 펼쳐서 그 줄로 간다. ----
  const [completedOpen, setCompletedOpen] = useState(false);
  const [target, setTarget] = useState<ChecklistTask>();
  const latest = useRef(completed);
  useEffect(() => { latest.current = completed; }, [completed]);
  // useSearchParams 의 값은 # 만 바뀐 이동에서도 새로 만들어진다. hashchange 는 라우터 이동에서 나지 않는다.
  const params = useSearchParams();
  useEffect(() => {
    const task = taskInHash(window.location.hash, latest.current);
    if (!task) return;
    setCompletedOpen(true);
    setTarget(task);
  }, [params]);
  useEffect(() => {
    if (!target) return;
    rowOf(target)?.scrollIntoView();
    setTarget(undefined);
  }, [target]);

  const onToggleCompleted = () => {
    if (completedOpen) clearTaskHash(completed);
    setCompletedOpen(!completedOpen);
  };

  return {
    pending, completed, input, saving, error, announcement, completedOpen,
    onInput: setInput, onAdd, onToggle, onRemove, onToggleCompleted, inputRef, completedRef,
  };
}
