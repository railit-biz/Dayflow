"use client";

import type { SearchEntry } from "./searchEntries";
import { SearchFrame } from "./SearchFrame";
import { SearchResults } from "./SearchResults";
import { useSearchOverlay } from "./useSearchOverlay";

export type { SearchEntry, SearchEntryType } from "./searchEntries";

export interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (entry: SearchEntry) => void;
}

/** 전체 검색(⌘K). 닫으면 검색어와 고른 위치를 버린다. */
export function SearchOverlay({ open, ...props }: SearchOverlayProps) {
  return open ? <OpenSearch {...props} /> : null;
}

function OpenSearch({ onClose, onNavigate }: Omit<SearchOverlayProps, "open">) {
  const pick = (entry: SearchEntry) => {
    onNavigate(entry);
    onClose();
  };
  const search = useSearchOverlay(pick);
  return (
    <SearchFrame
      label="빠른 검색"
      inputLabel="검색어 입력"
      placeholder="페이지, 거래, 일정, 메모, 구독, 스티커, 할 일 검색..."
      query={search.query}
      onQuery={search.search}
      onKeyDown={search.onKeyDown}
      inputRef={search.input}
      count={search.count}
      announcement={search.announcement}
      activeKey={search.activeKey}
      shortcutHint="다시 열기"
      onClose={onClose}
    >
      <SearchResults
        groups={search.groups}
        cursor={search.cursor}
        onPick={pick}
        onHover={search.setCursor}
        onMore={search.showMore}
      />
    </SearchFrame>
  );
}
