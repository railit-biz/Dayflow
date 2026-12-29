import { useEffect, useRef, useState } from "react";
import { useFormAction } from "@/hooks/useFormAction";
import { showToast } from "@/screens/mobile/shared/Toast";

export { SAVE_FAILED, DELETE_FAILED } from "@/hooks/useFormAction";

/** 처음 값에서 달라졌는지. 고쳤다가 되돌리면 달라지지 않은 것으로 본다. */
export function useChanged(values: readonly unknown[]): boolean {
  const current = JSON.stringify(values);
  const [initial] = useState(current);
  return current !== initial;
}

/**
 * 모바일 시트는 저장 성공 시 닫기 전에 토스트를 표시한다.
 * discardQuestion 이 있으면 저장하지 않고 닫을 때 먼저 묻고, 새로고침하거나 탭을 닫을 때도 브라우저가 묻는다.
 */
export function useSheetAction(onClose: () => void, discardQuestion?: string | false) {
  const action = useFormAction(onClose);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteConfirmation = useRef(false);

  const unsaved = !!discardQuestion;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const setDeleteConfirmation = (confirming: boolean) => {
    deleteConfirmation.current = confirming;
    setConfirmingDelete(confirming);
    action.clearError();
  };
  const perform = (
    work: () => Promise<unknown>,
    done: string,
    fail: string,
    onSuccess?: () => void,
  ) =>
    action.run(work, fail, () => {
      onSuccess?.();
      showToast(done);
    });

  // 폼에서 Enter가 제출을 일으켜도 삭제 확인 중에는 저장하지 않는다.
  const run: typeof perform = (...args) =>
    deleteConfirmation.current ? Promise.resolve() : perform(...args);
  const runDelete: typeof perform = (...args) =>
    deleteConfirmation.current ? perform(...args) : Promise.resolve();

  const close = () => {
    if (action.busy) return;
    if (discardQuestion && !window.confirm(discardQuestion)) return;
    action.close();
  };

  return { ...action, close, run, runDelete, confirmingDelete, setDeleteConfirmation };
}
