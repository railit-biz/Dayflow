"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { ResizableSticky } from "@/components/ResizableSticky";
import { cx } from "@/components/ui/cx";
import { stickyAuthorLabel, stickyDateLabel } from "@/data/sticky-notes";
import { DELETE_FAILED } from "@/hooks/useFormAction";
import { useQueuedPatch } from "@/hooks/useQueuedPatch";
import type { StickyNote } from "@/types";
import { SaveError } from "./BoardPanel";
import { keepFocus, neighborRow } from "./keepFocus";
import type { StickyDraft } from "./useDeskBoard";
import styles from "./StickyNotes.module.css";

interface StickyCardProps {
  note: StickyNote;
  onRemove: (id: StickyNote["id"]) => Promise<void>;
  onPatch: (id: StickyNote["id"], patch: StickyDraft) => Promise<void>;
  /** 마지막 스티커를 뗀 뒤 포커스를 받을 버튼 */
  addButton: RefObject<HTMLButtonElement | null>;
}

// 입력 중에는 로컬 draft만 갱신하고 blur 시점에 1회 commit. (IME 안전)
export function StickyCard({ note, onRemove, onPatch, addButton }: StickyCardProps) {
  const [draft, setDraft] = useState<StickyDraft>({});
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [removing, setRemoving] = useState(false);
  const deleting = useRef(false);
  const { save, saving, failed, reason, isWriting } = useQueuedPatch(async (patch: StickyDraft) => {
    await onPatch(note.id, patch);
    setDraft((current) => {
      const next = { ...current };
      if (patch.title === current.title) delete next.title;
      if (patch.text === current.text) delete next.text;
      return next;
    });
  });
  const title = draft.title ?? note.title ?? "";
  const text = draft.text ?? note.text;

  const textRef = useRef<HTMLTextAreaElement>(null);
  const deleteNote = async () => {
    if (isWriting() || deleting.current) return;
    deleting.current = true;
    setRemoving(true);
    setDeleteFailed(false);
    const card = textRef.current?.closest("li") ?? null;
    const next = neighborRow(card);
    const focusNext = keepFocus(card, () => (next?.isConnected ? next : addButton.current));
    try {
      await onRemove(note.id);
      focusNext?.();
    } catch {
      setDeleteFailed(true);
    } finally {
      deleting.current = false;
      setRemoving(false);
    }
  };

  // 본문 높이를 내용에 맞춘다. 상한(max-height)을 넘으면 CSS 가 스크롤로 바꾼다.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const fitHeight = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fitHeight();
    let width = el.offsetWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = el.offsetWidth;
      if (width === nextWidth) return;
      width = nextWidth;
      fitHeight();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <ResizableSticky note={note} className={cx(styles.sticky, styles[note.color])}>
      <div className={styles.stickyHead}>
        <input
          className={styles.stickyTitle}
          value={title}
          readOnly={removing}
          onChange={(event) => {
            const title = event.target.value;
            setDraft((current) => ({ ...current, title }));
          }}
          onBlur={() => {
            if (!deleting.current && draft.title !== undefined) void save({ title });
          }}
          placeholder="제목"
          title={title || undefined}
          aria-label="스티커 제목"
        />
        <button
          type="button"
          className={styles.stickyClose}
          onClick={deleteNote}
          aria-disabled={saving || removing || undefined}
          aria-label={`"${note.title || "제목 없음"}" 스티커 떼기`}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      <textarea
        ref={textRef}
        className={styles.stickyText}
        value={text}
        readOnly={removing}
        onChange={(event) => {
          const text = event.target.value;
          setDraft((current) => ({ ...current, text }));
        }}
        onBlur={() => {
          if (!deleting.current && draft.text !== undefined) void save({ text });
        }}
        placeholder="메모를 적어 주세요"
        aria-label="스티커 내용"
        rows={3}
      />
      {failed && <SaveError reason={reason} onRetry={() => { if (!deleting.current) void save(draft); }} />}
      {deleteFailed && <p className={styles.saveError} role="alert">{DELETE_FAILED}</p>}
      <p className={styles.stickyFoot}>
        {stickyAuthorLabel(note)} · {stickyDateLabel(note)}
      </p>
    </ResizableSticky>
  );
}
