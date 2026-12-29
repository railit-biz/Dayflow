// 예산을 얼마나 썼는지 정하는 기준. 홈(PC·모바일)의 남은 예산과 거래의 분류별 예산이 함께 쓴다.

/** 이 비율(%)부터 "거의 다 썼어요". */
export const BUDGET_NEAR_PERCENT = 85;

export type BudgetStatus = "normal" | "near" | "over";

/** 상태 배지 문구. 평소에는 배지를 달지 않는다. */
export const BUDGET_STATUS_LABEL: Record<Exclude<BudgetStatus, "normal">, string> = {
  near: "거의 다 썼어요",
  over: "초과",
};

export interface BudgetUsage {
  status: BudgetStatus;
  /** 화면에 적는 사용률(%). 반올림한 값이고 100 을 넘을 수 있다. */
  percent: number;
  /** 남은 돈. 넘었으면 0. */
  remaining: number;
  /** 넘은 돈. 넘지 않았으면 0. 예산에 딱 맞게 썼으면 상태는 over 이고 이 값은 0 이다. */
  excess: number;
}

/**
 * 100% 부터 초과다. 초과는 반올림한 비율이 아니라 금액으로 정해서, 돈이 조금이라도 남았는데
 * "초과"로 보이지 않게 한다(99.6% 는 100% 로 적히지만 거의 다 쓴 상태다).
 * 예산이 0 이하면 비교할 기준이 없어 normal.
 */
export function budgetUsage(spent: number, budget: number): BudgetUsage {
  if (budget <= 0) return { status: "normal", percent: 0, remaining: 0, excess: 0 };
  const percent = Math.round((spent / budget) * 100);
  return {
    status: spent >= budget ? "over" : percent >= BUDGET_NEAR_PERCENT ? "near" : "normal",
    percent,
    remaining: Math.max(0, budget - spent),
    excess: Math.max(0, spent - budget),
  };
}
