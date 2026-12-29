import { toLocalYm } from "@/lib/date";
import type { DataMode } from "@/store/dataMode";
import type { Txn } from "@/types";

const DAY_MS = 86_400_000;

export interface ProfileStats {
  /** 이번 달 기록 수 */
  month: number;
  /** 전체 기록 수 */
  total: number;
  /** 첫 기록부터 며칠째인지. 첫날이 1, 기록이 없으면 0 */
  days: number;
}

export function profileStats(txns: readonly Pick<Txn, "date">[], today: Date): ProfileStats {
  const monthKey = toLocalYm(today);
  let month = 0;
  let first = "";
  for (const { date } of txns) {
    if (date.startsWith(monthKey)) month++;
    if (!first || date < first) first = date;
  }
  if (!first) return { month, total: txns.length, days: 0 };
  // 현지 날짜끼리 세어 일광 절약 시간으로 하루 길이가 바뀌어도 어긋나지 않게 한다.
  const passed = (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.parse(`${first}T00:00:00Z`)) / DAY_MS;
  return { month, total: txns.length, days: Math.max(1, passed + 1) };
}

/** 기록이 어디에 저장되는지 */
export function syncState(mode: DataMode, signedIn: boolean): { sub: string; state: string } {
  if (mode === "mock") return { sub: "체험 모드라 이 기기에만 잠시 저장돼요", state: "체험 중" };
  return signedIn
    ? { sub: "로그인한 계정에 자동으로 저장돼요", state: "켜짐" }
    : { sub: "로그인하면 자동으로 저장돼요", state: "꺼짐" };
}
