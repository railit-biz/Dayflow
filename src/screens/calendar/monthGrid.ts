export interface MonthCell {
  d: number;
  /** 이 칸의 날짜 (인접 달 칸은 앞뒤 달) */
  date: Date;
  /** 인접 달 칸인지 */
  muted: boolean;
}

/** 일요일부터 시작하는 월 달력 칸. 그 달의 날이 들어가는 주만(4~6주) 만든다. */
export function monthGrid(year: number, month: number): MonthCell[] {
  const lead = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
    const date = new Date(year, month, i - lead + 1);
    return { d: date.getDate(), date, muted: i < lead || i >= lead + days };
  });
}
