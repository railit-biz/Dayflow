import { useDeferredValue, useMemo, useState } from "react";
import { useRecordSearch } from "@/hooks/useRecordSearch";
import { PER_GROUP, searchGroups } from "./searchGroups";

/** 검색어와 분류마다 펼친 개수. 검색어가 바뀌면 다시 처음 개수부터 보여 준다. */
export function useSearchSheet() {
  const [text, setText] = useState("");
  const [limits, setLimits] = useState<Record<string, number>>({});
  const query = useDeferredValue(text.trim().toLowerCase());
  const { txnHits, eventHits, memoHits, subHits, stickyHits, todoHits } = useRecordSearch(query, "newest");
  const groups = useMemo(
    () => query ? searchGroups(query, { txnHits, eventHits, memoHits, subHits, stickyHits, todoHits }, limits) : [],
    [query, txnHits, eventHits, memoHits, subHits, stickyHits, todoHits, limits],
  );

  return {
    text,
    query,
    groups,
    change: (value: string) => {
      setText(value);
      setLimits({});
    },
    showMore: (label: string) =>
      setLimits((prev) => ({ ...prev, [label]: (prev[label] ?? PER_GROUP) + PER_GROUP })),
  };
}
