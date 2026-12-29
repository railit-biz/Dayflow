// 월별 추이 막대그래프의 눈금과 높이. 금액은 원, 높이는 px.

/** 가장 큰 막대의 높이. 그 위 14px 은 금액 자리다. */
export const TREND_BAR_MAX = 158;
export const TREND_HEIGHT = TREND_BAR_MAX + 14;

/** value 를 넘지 않는 가장 큰 1 · 2 · 2.5 · 5 × 10ⁿ */
function niceFloor(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  const factor = [10, 5, 2.5, 2, 1].find((item) => item * power <= value) ?? 1;
  return factor * power;
}

export interface TrendScale {
  /** 0 을 포함한 눈금 금액. 모두 0 이면 0 하나뿐이다. */
  ticks: number[];
  height: (amount: number) => number;
}

/** max: 그래프에 나오는 가장 큰 금액 */
export function trendScale(max: number): TrendScale {
  if (!(max > 0)) return { ticks: [0], height: () => 0 };
  const step = niceFloor(max / 2);
  return {
    ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step),
    height: (amount) => (Math.max(0, amount) / max) * TREND_BAR_MAX,
  };
}

/** 눈금 글자(만원 단위). 만원이 안 되면 소수로 적는다. */
export const tickLabel = (amount: number) =>
  (amount / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: 4 });

/** 막대 위 금액(만원 단위). 0 으로 반올림되면 적지 않는다. */
export function barLabel(amount: number): string {
  const man = Math.round(amount / 10_000);
  return man > 0 ? man.toLocaleString("ko-KR") : "";
}
