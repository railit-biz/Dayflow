import { useRef, useState, type KeyboardEvent } from "react";
import { useRecordSearch } from "@/hooks/useRecordSearch";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import { MORE_COUNT, searchGroups, type SearchEntry, type SearchGroup, type SearchLimits } from "./searchEntries";

/** 전체 검색의 검색어, 고른 위치, 펼친 개수. */
export function useSearchOverlay(onPick: (entry: SearchEntry) => void) {
  const today = toLocalYmd(useToday());
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [limits, setLimits] = useState<SearchLimits>({});
  const input = useRef<HTMLInputElement>(null);
  const text = query.trim().toLowerCase();
  const hits = useRecordSearch(text, "newest");
  const { groups, entries, total } = searchGroups(text, hits, limits, today);
  // 결과가 줄면 마지막 줄을 고른 것으로 본다.
  const selected = Math.min(cursor, Math.max(0, entries.length - 1));
  const picked = entries.at(selected);

  return {
    query,
    /** 검색어가 있을 때만 "결과 23개" 를 보인다. */
    count: text ? total : undefined,
    groups,
    cursor: selected,
    activeKey: `${text}:${selected}`,
    announcement: picked
      ? `검색 결과 ${total}개, 표시한 ${entries.length}개 중 ${selected + 1}번째, ${picked.label}`
      : "검색 결과가 없어요",
    input,
    setCursor,
    search: (next: string) => {
      setQuery(next);
      setLimits({});
      setCursor(0);
    },
    /** 새로 펼친 첫 줄을 고르고 입력칸으로 돌아가 화살표를 이어서 쓴다. */
    showMore: (group: SearchGroup) => {
      setLimits((prev) => ({ ...prev, [group.type]: group.hits.length + MORE_COUNT }));
      setCursor(group.start + group.hits.length);
      input.current?.focus();
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing || !picked) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setCursor((selected + 1) % entries.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setCursor((selected - 1 + entries.length) % entries.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        onPick(picked);
      }
    },
  };
}
