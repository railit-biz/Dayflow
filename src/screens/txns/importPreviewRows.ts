// 거래 미리보기의 계산. 묶음·접기·문구만 정하고 선택이나 중복 판정은 바꾸지 않는다.
import { DOW } from "@/lib/date";
import { categoryKey, partyName } from "@/lib/ledger-automation";
import type { ImportRow } from "@/lib/transaction-import";

export type ReviewFlag = "duplicate" | "transfer" | "autopay" | "cash";

export const FLAG_LABEL: Record<ReviewFlag, string> = {
  duplicate: "중복 의심", transfer: "이체", autopay: "자동이체", cash: "현금",
};
const FLAG_ORDER: ReviewFlag[] = ["duplicate", "transfer", "autopay", "cash"];
// 종류마다 앞의 몇 건만 펼친다. 접는 건수가 적으면 그냥 다 보여 준다.
const FOLD = 5;
const MIN_FOLDED = 3;

export function flagOf(row: ImportRow): ReviewFlag {
  if (row.duplicate) return "duplicate";
  if (row.transferType === "cash") return "cash";
  return row.transferType ? "autopay" : "transfer";
}

export const needsReview = (row: ImportRow) => row.duplicate || row.transfer;
export const isInvalidRow = (row: ImportRow) => row.selected && !row.txn.label.trim();

/** "12.21 월". year 를 주면 다른 해일 때 연도까지 적는다. */
export function rowDate(date: string, year?: number) {
  const [y, m, d] = date.split("-").map(Number);
  const md = `${date.slice(5, 7)}.${date.slice(8, 10)}`;
  return `${year === undefined || y === year ? "" : `${y}.`}${md} ${DOW[new Date(y, m - 1, d).getDay()]}`;
}

export interface ReviewGroup {
  flag: ReviewFlag;
  all: ImportRow[];
  shown: ImportRow[];
  /** 접혀서 안 보이는 행 가운데 포함한 건수 */
  hiddenIncluded: number;
}

export function reviewGroups(rows: readonly ImportRow[], unfolded: ReadonlySet<ReviewFlag>): ReviewGroup[] {
  const pending = rows.filter(needsReview);
  return FLAG_ORDER.map((flag) => {
    const all = pending.filter((row) => flagOf(row) === flag);
    // 순서로만 접어서 포함 여부를 바꿔도 행이 사라지지 않는다. 거래명이 빈 행은 늘 보여 준다.
    const folded = !unfolded.has(flag) && all.length - FOLD >= MIN_FOLDED;
    const shown = folded ? all.filter((row, i) => i < FOLD || isInvalidRow(row)) : all;
    const hiddenIncluded = all.filter((row) => row.selected && !shown.includes(row)).length;
    return { flag, all, shown, hiddenIncluded };
  }).filter((group) => group.all.length > 0);
}

export interface MonthGroup {
  /** YYYY-MM */
  key: string;
  label: string;
  /** 같은 날은 이어서 놓는다. */
  rows: ImportRow[];
  selected: number;
  income: number;
  expense: number;
}

// 달 → 날 순으로 묶는다. 원문이 날짜순이 아니어도 같은 달·같은 날은 한 묶음이 되고, 처음 나온 순서를 따른다.
export function monthGroups(rows: readonly ImportRow[], year: number): MonthGroup[] {
  const months = new Map<string, Map<string, ImportRow[]>>();
  for (const row of rows) {
    const { date } = row.txn;
    const key = date.slice(0, 7);
    const days = months.get(key) ?? new Map<string, ImportRow[]>();
    months.set(key, days);
    const day = days.get(date);
    if (day) day.push(row);
    else days.set(date, [row]);
  }
  return [...months].map(([key, days]) => {
    const [y, m] = key.split("-").map(Number);
    const group: MonthGroup = {
      key, label: `${y === year ? "" : `${y}년 `}${m}월`, rows: [...days.values()].flat(), selected: 0, income: 0, expense: 0,
    };
    for (const { selected, txn } of group.rows) {
      if (!selected) continue;
      group.selected++;
      if (txn.type === "in") group.income += txn.amount;
      else group.expense += Math.abs(txn.amount);
    }
    return group;
  });
}

/** 확인이 필요한 행의 제목과 입력칸 이름 */
export function reviewText(row: ImportRow) {
  const { txn } = row;
  const party = txn.counterparty?.trim();
  // 사람에게 보낸 이체는 중복이어도 상대방으로 보여 준다. 자동이체·현금은 원래 이름을 쓴다.
  const personal = !!party && !row.transferType;
  return {
    title: personal
      ? (txn.type === "in" ? `${party}님이 보냄` : `${party}에게 보냄`)
      : txn.label.trim() || "거래명 없음",
    labelName: personal ? "용도" : "거래명",
    partyName: txn.type === "in" ? "입금자" : "받는 분",
  };
}

export function reviewNote(row: ImportRow): string | undefined {
  const { txn } = row;
  if (row.suggested && row.ruleApplied) return "지난 용도에 저장한 자동 분류를 적용했어요.";
  if (row.suggested) return `지난번과 같은 상대·금액이라 지난 용도(${txn.label} · ${txn.cat})를 채웠어요.`;
  if (row.previous) return `지난번 용도(${row.previous.label} · ${row.previous.cat})와 금액이 달라 채우지 않았어요.`;
  if (row.transferType === "bill") return "요금 자동이체로 보고 포함했어요. 분류를 확인해 주세요.";
  if (row.transferType === "autopay") return "카드대금·저축처럼 내 돈을 옮기는 거래라 제외했어요.";
  if (row.transferType === "cash") return "현금 사용을 따로 적는다면 제외해 주세요.";
}

/** 고른 분류를 다음에도 쓸지 물어볼 행이면 그 내용을, 아니면 null 을 돌려준다. */
export function rememberable(row: ImportRow, learned: ReadonlyMap<string, string>) {
  const { txn } = row;
  const party = partyName(txn.counterparty || row.originalMerchant);
  const category = txn.cat;
  if (!party || !category || !row.selected || (!row.categoryPicked && !row.ruleApplied)) return null;
  const saved = learned.get(categoryKey(txn.type, party)) === category;
  if (row.ruleApplied && !saved) return null;
  return { kind: txn.type, party, category, saved };
}
