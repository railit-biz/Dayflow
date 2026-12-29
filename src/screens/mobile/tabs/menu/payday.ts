import type { Tweaks } from "@/types";

// 월급일 선택칸의 값. "" 는 급여 기록으로 추정, "d:25" 는 매월 고정일.

type PaydayTweaks = Pick<Tweaks, "paydayType" | "payday">;

const DEFAULT_DAY = 25;

export const PAYDAY_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "기록으로 추정" },
  { value: "firstDay", label: "매월 1일" },
  ...Array.from({ length: 30 }, (_, i) => ({ value: `d:${i + 2}`, label: `매월 ${i + 2}일` })),
  { value: "lastDay", label: "매월 말일" },
];

export const paydayValue = ({ paydayType, payday }: PaydayTweaks): string =>
  paydayType === "fixed" ? `d:${payday ?? DEFAULT_DAY}` : (paydayType ?? "");

/** 고른 값을 환경설정으로 바꾼다. 고정일이 아니면 전에 고른 날짜를 건드리지 않는다. */
export function paydayPatch(value: string): PaydayTweaks {
  if (value.startsWith("d:")) return { paydayType: "fixed", payday: Number(value.slice(2)) };
  return { paydayType: value === "firstDay" || value === "lastDay" ? value : undefined };
}
