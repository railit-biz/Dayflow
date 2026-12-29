import { DOW } from "@/lib/date";
import type { Txn } from "@/types";
import type { LedgerDay } from "../ledgerHistory";

export interface HistoryDay extends LedgerDay {
  /** "12월 23일" */
  label: string;
  /** "오늘 · 수" / "화" */
  weekday: string;
}

/** 날짜 묶음의 머리 글. today 는 YYYY-MM-DD. */
export function historyDays(days: readonly LedgerDay[], today: string): HistoryDay[] {
  return days.map((day) => {
    const date = new Date(`${day.date}T00:00:00`);
    return {
      ...day,
      label: `${date.getMonth() + 1}월 ${date.getDate()}일`,
      weekday: (day.date === today ? "오늘 · " : "") + DOW[date.getDay()],
    };
  });
}

/** 거래 이름 아래 한 줄 — "12:40 · 식비 · 받는 분 김하늘" */
export const historySub = ({ time, cat, counterparty, type }: Txn): string =>
  [time, cat, counterparty && `${type === "in" ? "입금자" : "받는 분"} ${counterparty}`].filter(Boolean).join(" · ");
