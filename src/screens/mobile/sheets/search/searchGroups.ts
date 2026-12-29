import { memoPlainText } from "@/data/memos";
import { searchGroup } from "@/data/recordSearch";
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

/** 찾은 기록을 분류별 목록으로. 결과가 없는 분류는 뺀다. limits 는 분류마다 펼친 개수. */
export function searchGroups(records: SearchRecords, limits: Readonly<Record<string, number>>): SearchGroup[] {
  const group = <T,>(label: string, items: T[], toHit: (item: T) => SearchHit): SearchGroup => ({
    label,
    ...searchGroup(items, limits[label] ?? PER_GROUP, toHit),
  });

  return [
    group("거래", records.txnHits, (txn) => ({
      key: `t-${txn.id}`,
      icon: inferIcon(txn),
      title: txn.label || txn.cat || "거래",
      sub: join(md(txn.date), txn.cat, txn.counterparty),
      amount: { value: txn.amount, type: txn.type === "in" ? "in" : "out" },
      pick: { kind: "txn", txn },
    })),
    group("일정", records.eventHits, (event) => ({
      key: `e-${event.id}`,
      icon: "cal",
      title: event.title,
      sub: join(md(event.date), event.allDay ? "종일" : event.startTime, event.place),
      pick: { kind: "event", event },
    })),
    group("구독", records.subHits, (sub) => ({
      key: `s-${sub.id}`,
      icon: "repeat",
      title: sub.name,
      sub: join(formatBillingRule(sub), sub.status === "paused" ? "일시정지" : sub.cat),
      amount: { value: sub.price },
      pick: { kind: "sub", sub },
    })),
    group("메모", records.memoHits, (memo) => ({
      key: `m-${memo.id}`,
      icon: "note",
      title: memo.title || "제목 없음",
      sub: memoPlainText(memo.body).slice(0, 60),
      pick: { kind: "memo", memo },
    })),
    group("스티커", records.stickyHits, (note) => ({
      key: `n-${note.id}`,
      icon: "pin",
      title: note.title || note.text.split("\n")[0] || "스티커",
      sub: note.title ? note.text.split("\n")[0] : "",
      pick: { kind: "sticky", note },
    })),
    group("할 일", records.todoHits, (task) => ({
      key: `c-${task.id}`,
      icon: "check",
      title: task.text,
      sub: task.done ? "끝냄" : "오늘 할 일",
      pick: { kind: "todo", task },
    })),
  ].filter(({ total }) => total > 0);
}
