// 목록에 쓰는 짧은 날짜 표기. 날짜는 모두 "YYYY-MM-DD" 현지 날짜 문자열이다.
import { DOW, toLocalYmd } from "@/lib/date";

function localDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function shift(ymd: string, days: number): string {
  const date = localDate(ymd);
  date.setDate(date.getDate() + days);
  return toLocalYmd(date);
}

/** 표의 날짜 칸 — "오늘 12.23" / "어제 12.22" / "12.21 월". 줄이 많으면 yesterday 를 미리 계산해 넘긴다. */
export function dayLabel(date: string, today: string, yesterday: string = shift(today, -1)): string {
  const md = date.slice(5).replace("-", ".");
  if (date === today) return `오늘 ${md}`;
  if (date === yesterday) return `어제 ${md}`;
  return `${md} ${DOW[localDate(date).getDay()]}`;
}

/** 지난 기록 — "오늘" / "어제" / "내일" / "12.11" (한 자리 월·일에 0 을 붙이지 않는다) */
export function shortDayLabel(date: string, today: string): string {
  if (date === today) return "오늘";
  if (date === shift(today, -1)) return "어제";
  if (date === shift(today, 1)) return "내일";
  const day = localDate(date);
  return `${day.getMonth() + 1}.${day.getDate()}`;
}

/** 다가오는 일 — "오늘" / "내일" / "25일 금" / 달이 바뀌면 "1.2 토" */
export function upcomingDayLabel(date: string, today: string): string {
  if (date === today) return "오늘";
  if (date === shift(today, 1)) return "내일";
  const day = localDate(date);
  const dow = DOW[day.getDay()];
  return date.slice(0, 7) === today.slice(0, 7)
    ? `${day.getDate()}일 ${dow}`
    : `${day.getMonth() + 1}.${day.getDate()} ${dow}`;
}

/** "2027-01-10" → "2027.01.10" */
export const dotDate = (date: string): string => date.replaceAll("-", ".");
