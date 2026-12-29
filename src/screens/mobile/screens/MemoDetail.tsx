"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import type { MemoDoc } from "@/types";
import { createMemoDraft, useMemos } from "@/data/memos";
import { useDialog } from "@/hooks/useDialog";
import { MemoEditor } from "@/screens/memo/MemoEditor";
import { useKeyboardInsets } from "@/screens/memo/useKeyboardInsets";
import { MobileListState, MobileScreenState } from "@/screens/mobile/shared/MobileScreenState";
import styles from "./MemoDetail.module.css";

interface MemoDetailScreenProps {
  /** 열 메모. 없으면 빈 메모를 하나 만들어 편집한다. */
  memoId?: string;
  /** 브라우저 뒤로가기가 이 화면의 닫기를 부를 수 있게 넘긴다. */
  closeRef: { current: (() => void) | null };
  onClose: () => void;
}

/** 모바일 메모 편집 화면 — PC 와 같은 MemoEditor 를 전체 화면으로 띄운다. */
export const MemoDetailScreen = ({ memoId, closeRef, onClose }: MemoDetailScreenProps) => {
  const { all, status, upsert } = useMemos();
  const [newMemo, setNewMemo] = useState<MemoDoc | null>(null);
  const [failed, setFailed] = useState(false);
  const creating = useRef(false);
  const flushEditor = useRef<(() => Promise<boolean>) | null>(null);
  const closing = useRef(false);
  const close = async () => {
    if (closing.current) return;
    closing.current = true;
    // 키보드로 닫는 경우에도 제목의 blur 저장을 먼저 실행한다.
    dialog.current?.focus({ preventScroll: true });
    const flush = flushEditor.current;
    const saved = await (flush?.() ?? true);
    closing.current = false;
    if (saved && flush === flushEditor.current && dialog.current) onClose();
  };
  const dialog = useDialog(true, close, "panel");
  const { shell, body, foot, insets } = useKeyboardInsets();
  // 편집기가 고정·삭제 같은 버튼을 이 자리에 그린다. 메모를 불러오는 동안에도 뒤로 버튼은 남는다.
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  // StrictMode 의 effect 이중 실행에서 메모가 두 개 생기지 않게 막는다.
  const created = useRef(false);
  const memo = memoId ? all.find(({ id }) => String(id) === memoId) : newMemo;

  // 저장된 메모(발급된 id 포함)로 편집을 시작해야 이후 저장이 같은 행을 고친다.
  const create = useCallback(async () => {
    if (creating.current) return;
    creating.current = true;
    setFailed(false);
    try {
      setNewMemo(await upsert(createMemoDraft()));
    } catch {
      setFailed(true);
    } finally {
      creating.current = false;
    }
  }, [upsert]);

  useEffect(() => {
    closeRef.current = close;
    return () => { closeRef.current = null; };
  });

  useEffect(() => {
    if (memoId || created.current) return;
    created.current = true;
    void create();
  }, [memoId, create]);

  return (
    <div
      ref={shell}
      className={styles.screen}
      data-keyboard={insets.covered > 0 || undefined}
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <div
        ref={dialog}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="메모 편집"
        tabIndex={-1}
      >
        <header className={styles.head}>
          <IconButton variant="ghost" aria-label="뒤로" onClick={close}>
            <Icon name="chevronLeft" size={20} />
          </IconButton>
          <h1>메모</h1>
          <div ref={setActionsSlot} />
        </header>
        <div ref={body} className={styles.body}>
          {memo ? (
            <MemoEditor
              compact
              memo={memo}
              onDeleted={onClose}
              flushBeforeLeave={flushEditor}
              actionsSlot={actionsSlot}
              footRef={foot}
            />
          ) : memoId ? (
            <MobileListState
              status={status}
              loading="메모를 불러오고 있어요…"
              error="메모를 불러오지 못했어요"
              empty={{
                title: "메모를 찾을 수 없어요",
                description: "삭제되었거나 이 계정에서 볼 수 없는 메모예요.",
              }}
            />
          ) : failed ? (
            <MobileScreenState
              tone="error"
              title="새 메모를 만들지 못했어요"
              description="연결을 확인하고 다시 시도해 주세요."
              onRetry={() => void create()}
            />
          ) : (
            <MobileScreenState tone="status" title="새 메모를 준비하고 있어요…" />
          )}
        </div>
      </div>
    </div>
  );
};
