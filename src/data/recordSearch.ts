import { formatAmount } from "@/lib/format";
import type { CalendarEvent, MemoDoc, StickyNote, Txn } from "@/types";
import { memoText } from "./memos";

type SearchValue = string | number | null | undefined;

export function matches(query: string, ...fields: SearchValue[]) {
  return fields.some((value) => value != null && String(value).toLowerCase().includes(query));
}

export function transactionSummary(txn: Txn) {
  const money = formatAmount(txn.amount, { type: txn.type });
  return [txn.date, money, txn.cat, txn.counterparty].filter(Boolean).join(" · ");
}

export function eventSummary(event: CalendarEvent) {
  if (event.allDay) return `${event.date} · 종일`;
  return event.startTime ? `${event.date} ${event.startTime}` : event.date;
}

export function matchesTransaction(query: string, txn: Txn) {
  return matches(query, txn.label, txn.cat, txn.note, txn.memo, txn.counterparty, txn.date, Math.abs(txn.amount)) ||
    (/[₩,+−]/.test(query) && matches(query, transactionSummary(txn)));
}

export function matchesEvent(query: string, event: CalendarEvent) {
  return matches(query, event.title, event.place, event.memo, event.cat, event.date, event.startTime,
    event.allDay ? "종일" : undefined) ||
    (query.includes(" ") && matches(query, eventSummary(event)));
}

export function matchesMemo(query: string, memo: MemoDoc) {
  return matches(query, memo.title, ...memo.tags) || matches(query, memoText(memo), memo.excerpt);
}

/** 화면에 제목으로 보이는 이름. 순서를 정할 때도 이 이름을 본다. */
export const stickyName = ({ title, text }: Pick<StickyNote, "title" | "text">) => title || text.split("\n")[0];
export const txnTitle = ({ label, cat }: Pick<Txn, "label" | "cat">) => label || cat || "";

/** 0 이름이 검색어와 같음 · 1 이름에 들어 있음 · 2 이름이 아닌 곳에서 찾음 */
export function nameRank(query: string, name: string): number {
  const text = name.trim().toLowerCase();
  if (text === query) return 0;
  return text.includes(query) ? 1 : 2;
}

/** 이름이 맞는 것을 앞으로. 같은 순위끼리는 원래 순서를 지킨다. */
export function byName<T>(query: string, rows: readonly T[], nameOf: (row: T) => string): T[] {
  const ranks = new Map(rows.map((row) => [row, nameRank(query, nameOf(row))]));
  return [...rows].sort((a, b) => ranks.get(a)! - ranks.get(b)!);
}

/** 분류 묶음도 이름이 가장 잘 맞는 것부터. rank 는 그 묶음 첫 결과의 순위다. */
export function byRank<T extends { rank: number }>(groups: readonly T[]): T[] {
  return [...groups].sort((a, b) => a.rank - b.rank);
}

/** 화면에 그리는 순서대로 각 묶음의 첫 줄 번호를 매긴다. 화살표로 고르는 위치와 화면 순서를 맞춘다. */
export function withStart<T extends { hits: readonly unknown[] }>(groups: readonly T[]): (T & { start: number })[] {
  let start = 0;
  return groups.map((group) => {
    const placed = { ...group, start };
    start += group.hits.length;
    return placed;
  });
}

/** 이모지 가운데를 가리키면 그 앞으로 옮긴다. */
const wholeChar = (text: string, at: number) => (/[\uDC00-\uDFFF]/.test(text.charAt(at)) ? at - 1 : at);

/** 긴 글에서 검색어가 든 곳만 잘라 낸다. */
export function snippet(text: string, query: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  const at = line.toLowerCase().indexOf(query);
  if (at < 0) return line.slice(0, wholeChar(line, 40));
  const start = wholeChar(line, Math.max(0, at - 10));
  const end = wholeChar(line, at + query.length + 20);
  return `${start > 0 ? "…" : ""}${line.slice(start, end)}${end < line.length ? "…" : ""}`;
}

// 결과 줄에 보이지 않는 곳에서 찾았으면 어디서 찾았는지 적는다. 보이는 값으로 찾았으면 빈 글이다.

export function transactionReason(query: string, txn: Txn): string {
  if (matches(query, txn.label, txn.cat, txn.counterparty)) return "";
  const text = [txn.memo, txn.note].find((value) => matches(query, value));
  return text ? `메모: ${snippet(text, query)}` : "";
}

export function eventReason(query: string, event: CalendarEvent): string {
  if (matches(query, event.title, event.place)) return "";
  if (matches(query, event.memo)) return `메모: ${snippet(event.memo ?? "", query)}`;
  return matches(query, event.cat) ? `분류: ${event.cat}` : "";
}

/** 메모 제목 아래 한 줄. 본문 뒤쪽이나 태그에서 찾았으면 그 부분을 보인다. */
export function memoLine(query: string, memo: MemoDoc, length = 60): string {
  const text = memoText(memo);
  const head = text.slice(0, length);
  if (!query || matches(query, memo.title, head)) return head;
  if (matches(query, text)) return snippet(text, query);
  const tag = memo.tags.find((name) => matches(query, name));
  return tag ? `#${tag} · ${head}` : head;
}

/** 스티커 제목 아래 한 줄. 제목이 없으면 첫 줄이 제목 자리에 있다. */
export function stickyLine(query: string, note: Pick<StickyNote, "title" | "text">): string {
  const [first, ...rest] = note.text.split("\n");
  if (query && !matches(query, note.title, first) && matches(query, note.text)) return snippet(rest.join(" "), query);
  return note.title ? first : "";
}

/** 결과가 많은 분류만 추가로 펼친다. 검색어가 바뀌면 호출부에서 크기를 초기화한다. */
export function searchGroup<T, R>(items: readonly T[], limit: number, toHit: (row: T) => R) {
  return { total: items.length, hits: items.slice(0, limit).map(toHit) };
}
