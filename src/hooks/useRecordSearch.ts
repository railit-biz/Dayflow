import { useSubscriptions } from "@/data/subscriptions";
import { useStickyNotes } from "@/data/sticky-notes";
import { useChecklist } from "@/data/checklist";
import { useMemo } from "react";
import { useEvents } from "@/data/events";
import { useMemos } from "@/data/memos";
import { byName, matches, matchesEvent, matchesMemo, matchesTransaction, stickyName, txnTitle } from "@/data/recordSearch";
import { useTransactions } from "@/data/transactions";

/** 정규화한 검색어와 각 목록이 바뀔 때만 필터링한다. 이름이 맞는 것이 먼저고, 그 안에서 order 를 따른다. 더 보기 개수는 화면에서 관리한다. */
export function useRecordSearch(query: string, order: "source" | "newest" = "source") {
  const { all: transactions } = useTransactions();
  const { data: events } = useEvents();
  const { all: memos } = useMemos();

  const txnHits = useMemo(() => {
    if (!query) return [];
    const hits = transactions.filter((txn) => matchesTransaction(query, txn));
    if (order === "newest") hits.sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? ""));
    return byName(query, hits, txnTitle);
  }, [transactions, query, order]);

  const eventHits = useMemo(() => {
    if (!query) return [];
    const hits = events.filter((event) => matchesEvent(query, event));
    if (order === "newest") hits.sort((a, b) => b.date.localeCompare(a.date));
    return byName(query, hits, (event) => event.title);
  }, [events, query, order]);

  const memoHits = useMemo(
    () => query ? byName(query, memos.filter((memo) => matchesMemo(query, memo)), (memo) => memo.title) : [],
    [memos, query],
  );
  const { all: subs } = useSubscriptions();
  const { data: stickies } = useStickyNotes();
  const { data: todos } = useChecklist();

  const subHits = useMemo(() => query ? byName(query, subs.filter((s) => matches(query, s.name, s.cat, s.price)), (s) => s.name) : [], [query, subs]);
  const stickyHits = useMemo(() => query ? byName(query, stickies.filter((n) => matches(query, n.title, n.text)), stickyName) : [], [query, stickies]);
  const todoHits = useMemo(() => query ? byName(query, todos.filter((t) => matches(query, t.text)), (t) => t.text) : [], [query, todos]);

  return { txnHits, eventHits, memoHits, subHits, stickyHits, todoHits };
}
