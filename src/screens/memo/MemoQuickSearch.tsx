import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/Icon";
import { memoExcerpt, memoFolderLabel } from "@/data/memos";
import { useDialog } from "@/hooks/useDialog";
import type { MemoDoc } from "@/types";
import { quickMemoResults } from "./memoSearch";
import styles from "./MemoQuickSearch.module.css";

interface MemoQuickSearchProps {
  memos: readonly MemoDoc[];
  onClose: () => void;
  onPick: (id: MemoDoc["id"]) => void;
}

export function MemoQuickSearch({ memos, onClose, onPick }: MemoQuickSearchProps) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const panel = useDialog(true, onClose);
  const results = useMemo(() => quickMemoResults(memos, q), [memos, q]);
  const lastIndex = Math.max(0, results.length - 1);
  const selected = Math.min(cursor, lastIndex);

  const list = useRef<HTMLDivElement>(null);
  const move = (next: number) => {
    setCursor(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  // 한 글자마다 읽지 않도록 입력이 잠깐 멈춘 뒤에 고른 결과를 알린다.
  const picked = results[selected];
  const message = picked
    ? `검색 결과 ${results.length}개 중 ${selected + 1}번째, ${picked.title || "제목 없음"}`
    : "일치하는 메모가 없어요";
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAnnouncement(message), 250);
    return () => clearTimeout(timer);
  }, [message]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(Math.min(selected + 1, lastIndex));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(Math.max(selected - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (picked) onPick(picked.id);
    }
  };

  return (
    <div
      className={styles.quickBackdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        className={styles.quickPanel}
        role="dialog"
        aria-label="메모 빠른 검색"
        aria-modal="true"
      >
        <div className={styles.quickInputRow}>
          <Icon name="search" size={16} />
          <input
            className={styles.quickInput}
            placeholder="제목·태그·본문 검색…"
            aria-label="메모 빠른 검색"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setCursor(0);
            }}
            onKeyDown={onKeyDown}
          />
          <kbd className={styles.quickKbd}>Esc</kbd>
        </div>
        <span className={styles.srOnly} role="status" aria-atomic="true">{announcement}</span>
        <div ref={list} className={styles.quickResults}>
          {results.length === 0 && (
            <p className={styles.quickEmpty}>일치하는 메모가 없어요.</p>
          )}
          {results.map((m, i) => (
            <button
              key={m.id}
              type="button"
              className={`${styles.quickItem}${i === selected ? ` ${styles.on}` : ""}`}
              onMouseEnter={() => setCursor(i)}
              onClick={() => onPick(m.id)}
            >
              <span className={styles.quickItemTitle}>{m.title}</span>
              <span className={styles.quickItemMeta}>
                {memoFolderLabel(m.folder)}
                {m.tags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    {m.tags.slice(0, 3).map((t) => (
                      <span key={t} className={styles.quickItemTag}>
                        #{t}
                      </span>
                    ))}
                  </>
                )}
              </span>
              <span className={styles.quickItemExcerpt}>
                {memoExcerpt(m, 80)}
              </span>
            </button>
          ))}
        </div>
        <div className={styles.quickFoot}>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> 이동
          </span>
          <span>
            <kbd>Enter</kbd> 열기
          </span>
          <span>
            <kbd>⌘K</kbd> 열고 닫기
          </span>
        </div>
      </div>
    </div>
  );
}
