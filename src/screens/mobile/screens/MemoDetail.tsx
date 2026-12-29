"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MemoDoc } from "@/types";
import { createMemoDraft, useMemos } from "@/data/memos";
import { useDialog } from "@/hooks/useDialog";
import { visibleTop } from "@/lib/visible-area";
import { keyboardInsets } from "@/screens/memo/keyboardInsets";
import { MemoEditor } from "@/screens/memo/MemoEditor";
import { MobileListState, MobileScreenState } from "@/screens/mobile/shared/MobileScreenState";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import styles from "./MemoDetail.module.css";

interface MemoDetailScreenProps {
  /** 열 메모. 없으면 빈 메모를 하나 만들어 편집한다. */
  memoId?: string;
  /** 브라우저 뒤로가기가 이 화면의 닫기를 부를 수 있게 넘긴다. */
  closeRef: { current: (() => void) | null };
  onClose: () => void;
}

/** iOS 는 키보드가 떠도 fixed 화면이 줄지 않는다. 키보드에 가린 만큼 안쪽을 줄이고 커서를 보이게 한다. */
function useKeyboardInsets() {
  const shell = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState({ top: 0, bottom: 0, covered: 0 });

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const bounds = shell.current?.getBoundingClientRect();
      if (!bounds) return;
      const next = keyboardInsets(bounds, {
        top: visibleTop(viewport, window.scrollY), height: viewport.height, scale: viewport.scale,
      });
      setInsets((prev) => prev.top === next.top && prev.bottom === next.bottom ? prev : next);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
    };
  }, []);

  // 화면이 밀리기만 할 때(covered 그대로)는 위쪽을 읽는 사용자를 커서로 끌고 가지 않는다.
  useEffect(() => {
    const active = document.activeElement;
    const scroller = body.current;
    if (insets.covered === 0 || !scroller || !(active instanceof HTMLElement) || !scroller.contains(active)) return;
    // 본문은 화면보다 길 수 있어 칸이 아니라 커서 위치를 기준으로 맞춘다.
    const selection = active.isContentEditable ? window.getSelection() : null;
    const node = selection?.focusNode;
    const line = node instanceof HTMLElement ? node : node?.parentElement;
    const caret = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : null;
    const target = caret?.height ? caret : (line ?? active).getBoundingClientRect();
    const hidden = target.bottom + 16 - scroller.getBoundingClientRect().bottom;
    if (hidden > 0) scroller.scrollTop += hidden;
  }, [insets.covered]);

  return { shell, body, insets };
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
  const { shell, body, insets } = useKeyboardInsets();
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
    <div ref={shell} className={styles.screen} style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <div
        ref={dialog}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="메모 편집"
        tabIndex={-1}
      >
        <SubHeader title={memoId ? "메모" : "새 메모"} onBack={close} />
        <div ref={body} className={styles.body}>
          {memo ? (
            <MemoEditor compact memo={memo} onDeleted={onClose} flushBeforeLeave={flushEditor} />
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
