import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { SearchFrame, SearchRow } from "@/components/SearchOverlay/SearchFrame";
import { EmptyState } from "@/components/ui";
import { memoExcerpt, memoFolderLabel } from "@/data/memos";
import type { MemoDoc } from "@/types";
import { memoTitle } from "./memoList";
import { quickMemoResults } from "./memoSearch";

interface MemoQuickSearchProps {
  memos: readonly MemoDoc[];
  onClose: () => void;
  onPick: (id: MemoDoc["id"]) => void;
}

export function MemoQuickSearch({ memos, onClose, onPick }: MemoQuickSearchProps) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const results = useMemo(() => quickMemoResults(memos, q), [memos, q]);
  const lastIndex = Math.max(0, results.length - 1);
  const selected = Math.min(cursor, lastIndex);

  // 한 글자마다 읽지 않도록 입력이 잠깐 멈춘 뒤에 고른 결과를 알린다.
  const picked = results[selected];
  const message = picked
    ? `검색 결과 ${results.length}개 중 ${selected + 1}번째, ${memoTitle(picked)}`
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
      setCursor(Math.min(selected + 1, lastIndex));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor(Math.max(selected - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (picked) onPick(picked.id);
    }
  };

  return (
    <SearchFrame
      label="메모 빠른 검색"
      inputLabel="메모 빠른 검색"
      placeholder="제목·태그·본문 검색…"
      query={q}
      onQuery={(next) => {
        setQ(next);
        setCursor(0);
      }}
      onKeyDown={onKeyDown}
      announcement={announcement}
      activeKey={`${q}:${selected}`}
      shortcutHint="열고 닫기"
      onClose={onClose}
    >
      <MemoQuickResults results={results} selected={selected} onHover={setCursor} onPick={onPick} />
    </SearchFrame>
  );
}

export interface MemoQuickResultsProps {
  results: readonly MemoDoc[];
  selected: number;
  onHover: (index: number) => void;
  onPick: (id: MemoDoc["id"]) => void;
}

export function MemoQuickResults({ results, selected, onHover, onPick }: MemoQuickResultsProps) {
  if (results.length === 0) return <EmptyState compact title="일치하는 메모가 없어요" />;
  return results.map((memo, index) => (
    <SearchRow
      key={memo.id}
      icon="note"
      title={memoTitle(memo)}
      sub={[memo.tags.slice(0, 3).map((tag) => `#${tag}`).join(" "), memoExcerpt(memo, 80)].filter(Boolean).join(" · ")}
      value={memoFolderLabel(memo.folder)}
      active={index === selected}
      onHover={() => onHover(index)}
      onPick={() => onPick(memo.id)}
    />
  ));
}
