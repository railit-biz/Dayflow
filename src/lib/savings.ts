export type GoalInput = { name: string; target: number; saved: number; deadline: string };
export type SavingsGoal = GoalInput & { id: string };

/** 무료 플랜의 저축 목표 개수. DB 의 savings_limit 트리거(0018)와 같은 값이어야 한다. */
export const FREE_GOALS = 1;

export function savingsProgress({ target, saved, deadline }: GoalInput, today: string) {
  const remaining = Math.max(0, target - saved);
  const [year, month] = today.split("-").map(Number);
  const [endYear, endMonth] = deadline.split("-").map(Number);
  const months = deadline < today ? 0 : (endYear - year) * 12 + endMonth - month + 1;
  return {
    remaining, months,
    percent: Math.min(100, Math.floor(saved * 100 / target)),
    monthly: months ? Math.ceil(remaining / months) : null,
  };
}

export interface GoalRow {
  goal: SavingsGoal;
  percent: number;
  remaining: number;
  /** 목표일까지 매월 모아야 하는 돈. 기한이 지났으면 null. */
  monthly: number | null;
  state: "saving" | "done" | "overdue";
  /** 무료 한도를 넘겨 보관만 하는 목표 */
  stored: boolean;
}

export function goalRows(goals: readonly SavingsGoal[], today: string, pro: boolean): GoalRow[] {
  return goals.map((goal, index) => {
    const { percent, remaining, monthly } = savingsProgress(goal, today);
    return {
      goal, percent, remaining, monthly,
      state: remaining === 0 ? "done" : monthly === null ? "overdue" : "saving",
      stored: !pro && index >= FREE_GOALS,
    };
  });
}
