import {
  byRank, eventReason, matches, memoLine, nameRank, searchGroup, stickyLine, stickyName, transactionReason, txnTitle,
} from "@/data/recordSearch";
import { formatBillingRule } from "@/data/subscriptions";
import { inferIcon } from "@/data/transactions";
import type { CalendarEvent, ChecklistTask, MemoDoc, StickyNote, Subscription, Txn, TxnType } from "@/types";

export type SearchRoute = "ledger" | "calendar" | "memo" | "subs";

export type SearchPick =
  | { kind: "txn"; txn: Txn }
  | { kind: "event"; event: CalendarEvent }
  | { kind: "sub"; sub: Subscription }
  | { kind: "memo"; memo: MemoDoc }
  | { kind: "sticky"; note: StickyNote }
  | { kind: "todo"; task: ChecklistTask }
  | { kind: "route"; route: SearchRoute };

/** useRecordSearch 가 찾은 기록 */
export interface SearchRecords {
  txnHits: Txn[];
  eventHits: CalendarEvent[];
  memoHits: MemoDoc[];
  subHits: Subscription[];
  stickyHits: StickyNote[];
  todoHits: ChecklistTask[];
}

export interface SearchHit {
  key: string;
  icon: string;
  title: string;
  sub: string;
  amount?: { value: number; type?: TxnType };
  pick: SearchPick;
}

export interface SearchGroup {
  label: string;
  total: number;
  hits: SearchHit[];
}

/** 분류마다 처음 보여 주고, "더 보기"를 누를 때마다 더하는 개수 */
export const PER_GROUP = 5;

const md = (ymd: string) => `${Number(ymd.slice(5, 7))}.${Number(ymd.slice(8, 10))}`;
const join = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(" · ");

/**
 * 찾은 기록을 분류별 목록으로. 이름이 가장 잘 맞는 분류가 먼저 오고, 결과가 없는 분류는 뺀다.
 * records 는 분류 안에서 이미 이름순으로 정렬돼 있다. limits 는 분류마다 펼친 개수.
 */
export function searchGroups(query: string, records: SearchRecords, limits: Readonly<Record<string, number>>): SearchGroup[] {
  const group = <T,>(label: string, items: T[], nameOf: (item: T) => string, toHit: (item: T) => SearchHit) => ({
    label,
    rank: items.length ? nameRank(query, nameOf(items[0])) : 2,
    ...searchGroup(items, limits[label] ?? PER_GROUP, toHit),
  });

  const groups = [
    group("거래", records.txnHits, txnTitle, (txn) => ({
      key: `t-${txn.id}`,
      icon: inferIcon(txn),
      title: txnTitle(txn) || "거래",
      // 좁은 화면에서 줄 끝이 잘려도 찾은 까닭은 보이게 앞에 둔다.
      sub: join(transactionReason(query, txn), md(txn.date), txn.cat, txn.counterparty),
      amount: { value: txn.amount, type: txn.type === "in" ? "in" : "out" },
      pick: { kind: "txn", txn },
    })),
    group("일정", records.eventHits, (event) => event.title, (event) => ({
      key: `e-${event.id}`,
      icon: "cal",
      title: event.title,
      sub: join(eventReason(query, event), md(event.date), event.allDay ? "종일" : event.startTime, event.place),
      pick: { kind: "event", event },
    })),
    group("구독", records.subHits, (sub) => sub.name, (sub) => ({
      key: `s-${sub.id}`,
      icon: "repeat",
      title: sub.name,
      sub: join(
        // 일시정지한 구독은 분류가 보이지 않는다.
        sub.status === "paused" && !matches(query, sub.name) && matches(query, sub.cat) && `분류: ${sub.cat}`,
        formatBillingRule(sub), sub.status === "paused" ? "일시정지" : sub.cat,
      ),
      amount: { value: sub.price },
      pick: { kind: "sub", sub },
    })),
    group("메모", records.memoHits, (memo) => memo.title, (memo) => ({
      key: `m-${memo.id}`,
      icon: "note",
      title: memo.title || "제목 없음",
      sub: memoLine(query, memo),
      pick: { kind: "memo", memo },
    })),
    group("스티커", records.stickyHits, stickyName, (note) => ({
      key: `n-${note.id}`,
      icon: "pin",
      title: stickyName(note) || "스티커",
      sub: stickyLine(query, note),
      pick: { kind: "sticky", note },
    })),
    group("할 일", records.todoHits, (task) => task.text, (task) => ({
      key: `c-${task.id}`,
      icon: "check",
      title: task.text,
      sub: task.done ? "끝냄" : "오늘 할 일",
      pick: { kind: "todo", task },
    })),
  ].filter(({ total }) => total > 0);
  return byRank(groups);
}
