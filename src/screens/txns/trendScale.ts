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

/** 적은 금액이 천장까지 차 보이지 않게 그래프 꼭대기는 이보다 낮추지 않는다. */
const MIN_TOP = 20_000;

/** largest: 그래프에 나오는 가장 큰 금액 */
export function trendScale(largest: number): TrendScale {
  if (!(largest > 0)) return { ticks: [0], height: () => 0 };
  const max = Math.max(largest, MIN_TOP);
  const step = niceFloor(max / 2);
  return {
    ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step),
    height: (amount) => (Math.max(0, amount) / max) * TREND_BAR_MAX,
  };
}

/** 눈금 글자(만원 단위). 2.5만 간격이면 소수로 적는다. */
export const tickLabel = (amount: number) =>
  (amount / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: 1 });

/** 막대 위 금액(만원 단위). 10만 원보다 작으면 소수 한 자리까지. 0 으로 반올림되면 적지 않는다. */
export function barLabel(amount: number): string {
  const text = (amount / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: amount < 100_000 ? 1 : 0 });
  return text === "0" ? "" : text;
}
