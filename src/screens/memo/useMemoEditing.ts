import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useMemos } from "@/data/memos";
import { getDataSource } from "@/data/source";
import { saveFailure } from "@/data/source/save-error";
import { DELETE_FAILED, SAVE_FAILED } from "@/hooks/useFormAction";
import type { MemoDoc } from "@/types";
import { createMemoEdits } from "./memoEdits";
import { memoTitle } from "./memoList";

const BODY_SAVE_DELAY_MS = 800;

interface MemoEditingOptions {
  onDeleted?: (id: MemoDoc["id"]) => void;
  onSaved?: (memo: MemoDoc) => void;
  onPendingChange?: (id: MemoDoc["id"] | null) => void;
  flushBeforeLeave?: RefObject<(() => Promise<boolean>) | null>;
}

/** 메모 한 건의 자동 저장, 떠나기 전 저장, 삭제. 메모 ID별로 마운트하는 편집기 안에서만 쓴다. */
export function useMemoEditing(memo: MemoDoc, { onDeleted, onSaved, onPendingChange, flushBeforeLeave }: MemoEditingOptions) {
  const { all, upsert, remove } = useMemos();
  const stored = all.find((m) => m.id === memo.id) ?? memo;
  const onSavedRef = useRef(onSaved);
  const deletedRef = useRef(false);
  const deleting = useRef(false);
  const mounted = useRef(true);
  const [deleteError, setDeleteError] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  // 이전 계정의 작업은 처음 연결한 저장소에만 남긴다.
  const [edits] = useState(() => {
    const { store } = getDataSource().memos;
    return createMemoEdits(async (patch) => {
      const latest = store.getSnapshot().find((row) => row.id === memo.id);
      if (!latest) throw new Error("저장할 메모를 찾을 수 없어요.");
      const saved = await upsert({ ...latest, ...patch });
      if (mounted.current) onSavedRef.current?.(saved);
    });
  });
  const { patch, dirty, status, reason } = useSyncExternalStore(
    edits.subscribe, edits.getSnapshot, edits.getSnapshot,
  );
  const active: MemoDoc = { ...stored, ...patch };
  const save = (change: Parameters<typeof edits.save>[0]) => {
    if (!deletedRef.current && !deleting.current) void edits.save(change);
  };

  // 같은 화면에서 태그를 연달아 고쳐도 아직 그리지 않은 변경 위에 쌓는다.
  const latestTags = () => edits.getSnapshot().patch.tags ?? stored.tags;
  const addTag = (tag: string) => {
    const tags = latestTags();
    if (tag && !tags.includes(tag)) save({ tags: [...tags, tag] });
  };
  const removeTag = (tag: string) => save({ tags: latestTags().filter((value) => value !== tag) });

  const bodyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageBody = (html: string) => {
    if (deleting.current || deletedRef.current) return;
    edits.stage("body", html);
    if (bodyTimer.current) clearTimeout(bodyTimer.current);
    bodyTimer.current = setTimeout(() => edits.commit("body"), BODY_SAVE_DELAY_MS);
  };
  const flush = useCallback(() => {
    if (bodyTimer.current) {
      clearTimeout(bodyTimer.current);
      bodyTimer.current = null;
    }
    if (deletedRef.current || deleting.current) return Promise.resolve(false);
    return edits.flush();
  }, [edits]);

  // 언마운트(메모 전환 포함) 때 남은 제목과 본문을 저장한다.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void flush();
    };
  }, [flush]);
  useEffect(() => {
    if (!flushBeforeLeave) return;
    flushBeforeLeave.current = flush;
    return () => {
      flushBeforeLeave.current = null;
    };
  }, [flushBeforeLeave, flush]);

  const pending = dirty || status === "saving" || status === "error";
  useEffect(() => {
    onPendingChange?.(pending ? memo.id : null);
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", saveWhenHidden);
    };
  }, [pending, onPendingChange, memo.id, flush]);

  const deleteMemo = async () => {
    if (deleting.current || !window.confirm(`"${memoTitle(active)}" 메모를 삭제할까요?`)) return;
    deleting.current = true;
    setDeleteError("");
    setDeletePending(true);
    try {
      if (!(await edits.removeAfterSave(() => remove(active.id)))) return;
      deletedRef.current = true;
      onDeleted?.(active.id);
    } catch {
      setDeleteError(DELETE_FAILED);
    } finally {
      deleting.current = false;
      setDeletePending(false);
    }
  };

  // 삭제하는 동안 편집기가 inert 라 포커스를 잃는다. 지우지 못했으면 누른 버튼으로 돌려준다.
  const deleteButton = useRef<HTMLButtonElement>(null);
  const deleteStarted = useRef(false);
  useEffect(() => {
    if (deletePending) {
      deleteStarted.current = true;
    } else if (deleteStarted.current) {
      deleteStarted.current = false;
      if (!deletedRef.current && document.activeElement === document.body) deleteButton.current?.focus();
    }
  }, [deletePending]);

  return {
    active,
    status,
    pending,
    saveError: status === "error" ? saveFailure(reason, SAVE_FAILED) : "",
    save,
    addTag,
    removeTag,
    stageTitle: (title: string) => edits.stage("title", title),
    commitTitle: () => edits.commit("title"),
    stageBody,
    flush,
    deleteMemo,
    deletePending,
    deleteError,
    deleteButton,
  };
}
