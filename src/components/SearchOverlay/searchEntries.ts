import {
  byRank, eventReason, matches, memoLine, nameRank, searchGroup, stickyLine, stickyName, transactionReason, txnTitle,
} from "@/data/recordSearch";
import type { useRecordSearch } from "@/hooks/useRecordSearch";
import { DOW } from "@/lib/date";
import { IMAGE_TOOLS_PUBLIC } from "@/lib/feature-flags";
import { formatAmount } from "@/lib/format";
import type { NavKey } from "@/lib/nav";
import type { CalendarEvent, Txn } from "@/types";

// 전체 검색(⌘K)의 결과를 만드는 계산. 화면과 저장소를 모른다.

export type SearchEntryType = "page" | "txn" | "event" | "memo" | "sub" | "sticky" | "todo";

export type SearchEntry = {
  label: string;
  /** 제목 아래 보조 글. 없으면 제목만 그린다. */
  sub: string;
  icon: string;
  /** 오른쪽 값(금액, 날짜) */
  value?: string;
  valueTone?: "income" | "expense";
} & (
  | { type: "sub" | "sticky" | "todo"; id: "subs" | "home"; anchor: string }
  | { type: "page"; id: NavKey }
  | { type: "txn"; id: "txns"; txn: Txn }
  | { type: "event"; id: "calendar"; event: CalendarEvent }
  | { type: "memo"; id: "memo"; memoId: string }
);

// 페이지 목록은 사이드바 정보 구조(docs/redesign-2026-12.md §5.1)와 같은 이름을 쓴다.
// 가계부는 거래로 합쳐졌으므로 따로 두지 않고, 예전 이름("대시보드", "가계부",
// "거래내역")으로 찾아도 걸리도록 sub 에 남긴다.
const PAGE_INDEX: SearchEntry[] = [
  { type: "page", id: "home", label: "홈", sub: "대시보드 · 오늘 한눈에", icon: "home" },
  {
    type: "page",
    id: "txns",
    label: "거래",
    sub: "가계부 · 거래내역 · 수입 · 지출 · 분석",
    icon: "cash",
  },
  { type: "page", id: "subs", label: "정기구독", sub: "구독 관리", icon: "repeat" },
  { type: "page", id: "calendar", label: "캘린더", sub: "일정 · 이벤트", icon: "cal" },
  { type: "page", id: "memo", label: "메모", sub: "장문 메모", icon: "note" },
  { type: "page", id: "salary", label: "연봉 계산기", sub: "실수령액 계산", icon: "coin" },
  { type: "page", id: "loan", label: "대출 이자 계산기", sub: "원리금/원금 균등", icon: "cash" },
  ...(IMAGE_TOOLS_PUBLIC
    ? ([
        { type: "page", id: "crop", label: "이미지 자르기", sub: "비율 / 크롭", icon: "crop" },
        { type: "page", id: "pdf", label: "이미지 → PDF", sub: "한번에 변환", icon: "pdf" },
      ] as SearchEntry[])
    : []),
  { type: "page", id: "settings", label: "환경설정", sub: "테마 · 계정", icon: "settings" },
];

/** 분류마다 처음 보이는 개수와 "더 보기" 한 번에 늘어나는 개수. */
const FIRST_COUNT = 3;
export const MORE_COUNT = 20;
const SHORTCUT_COUNT = 6;

export type SearchLimits = Partial<Record<SearchEntryType, number>>;
export type SearchHits = ReturnType<typeof useRecordSearch>;

export interface SearchGroup {
  type: SearchEntryType;
  /** "거래 · 16개", 검색어가 없으면 "바로가기" */
  heading: string;
  /** 남은 결과가 있을 때의 버튼 이름 */
  moreLabel?: string;
  hits: SearchEntry[];
  /** 전체 결과에서 이 묶음의 첫 줄이 몇 번째인지. 화살표로 고르는 위치와 맞춘다. */
  start: number;
}

/** "12.15 화". 다른 해면 "2027.01.10 일". */
export function searchDate(date: string, today: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const text = (date.slice(0, 4) === today.slice(0, 4) ? date.slice(5) : date).replaceAll("-", ".");
  return `${text} ${DOW[new Date(year, month - 1, day).getDay()]}`;
}

const joined = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(" · ");

/** 화면에 보이는 순서대로 묶는다. 페이지 다음은 이름이 가장 잘 맞는 분류부터다. query 는 앞뒤 공백을 떼고 소문자로 바꾼 검색어다. */
export function searchGroups(query: string, hits: SearchHits, limits: SearchLimits, today: string) {
  const groups: SearchGroup[] = [];
  let shown = 0;
  let total = 0;
  function add<T>(type: SearchEntryType, name: string, rows: readonly T[], format: (row: T) => SearchEntry) {
    if (!rows.length) return;
    const group = searchGroup(rows, limits[type] ?? (query ? FIRST_COUNT : SHORTCUT_COUNT), format);
    groups.push({
      type,
      heading: query ? `${name} · ${group.total}개` : "바로가기",
      moreLabel: group.total > group.hits.length ? `${name} 더 보기` : undefined,
      hits: group.hits,
      start: shown,
    });
    shown += group.hits.length;
    total += group.total;
  }

  add("page", "페이지", query
    ? PAGE_INDEX.filter((page) => matches(query, page.label, page.sub, `${page.label} ${page.sub}`))
    : PAGE_INDEX.slice(0, SHORTCUT_COUNT), (page) => page);
  if (query) {
    const later: { rank: number; add: () => void }[] = [];
    // hits 는 이름이 맞는 것부터라 첫 결과가 그 분류의 순위다.
    const queue = <T,>(type: SearchEntryType, name: string, rows: readonly T[], nameOf: (row: T) => string, format: (row: T) => SearchEntry) => {
      if (rows.length) later.push({ rank: nameRank(query, nameOf(rows[0])), add: () => add(type, name, rows, format) });
    };
    queue("txn", "거래", hits.txnHits, txnTitle, (txn) => ({
      type: "txn", id: "txns", txn, icon: txn.icon || "cash",
      label: txn.label || txn.note || txn.cat || "(이름 없음)",
      sub: joined(searchDate(txn.date, today), txn.cat, txn.counterparty, transactionReason(query, txn)),
      value: formatAmount(txn.amount, { type: txn.type }),
      valueTone: txn.type === "in" ? "income" : "expense",
    }));
    queue("event", "일정", hits.eventHits, (event) => event.title, (event) => ({
      type: "event", id: "calendar", event, icon: "cal",
      label: event.title || "(제목 없음)",
      sub: joined(event.place || event.cat, matches(query, event.cat) && !event.place ? "" : eventReason(query, event)),
      value: [searchDate(event.date, today), event.allDay ? "종일" : event.startTime].filter(Boolean).join(" "),
    }));
    queue("memo", "메모", hits.memoHits, (memo) => memo.title, (memo) => ({
      type: "memo", id: "memo", memoId: String(memo.id), icon: "note",
      label: memo.title || "(제목 없음)", sub: memoLine(query, memo),
    }));
    queue("sub", "구독", hits.subHits, (sub) => sub.name, (sub) => ({
      type: "sub", id: "subs", anchor: "sub-" + sub.id, icon: "repeat",
      label: sub.name, sub: sub.cat, value: formatAmount(sub.price), valueTone: "expense",
    }));
    queue("sticky", "스티커", hits.stickyHits, stickyName, (note) => ({
      type: "sticky", id: "home", anchor: "sticky-" + note.id, icon: "pin",
      label: stickyName(note), sub: stickyLine(query, note) || "내 보드",
    }));
    queue("todo", "할 일", hits.todoHits, (task) => task.text, (task) => ({
      type: "todo", id: "home", anchor: "todo-" + task.id, icon: "check",
      label: task.text, sub: task.done ? "완료" : "오늘 할 일",
    }));
    for (const group of byRank(later)) group.add();
  }
  return { groups, total, entries: groups.flatMap((group) => group.hits) };
}
