import type { calcLoan, LoanType } from "./calculator";

export type LoanResult = ReturnType<typeof calcLoan>;

/** 월 납입금이 어떤 값인지 알려 주는 첫 배지 */
export function payLabel(type: LoanType, appliedGrace: number): string {
  if (type === "equal-principal") return "원금 상환 첫 회 납입액";
  if (type === "balloon") return "월 이자";
  return appliedGrace > 0 ? "거치 종료 후 고정 납입액" : "고정 납입액";
}

/** 총 상환액을 원금과 이자로 나눈다. 갚을 것이 없으면 null. */
export function loanShares({ totalPay, totalInterest }: LoanResult) {
  if (totalPay <= 0) return null;
  const interest = Math.round((totalInterest / totalPay) * 100);
  return { principal: 100 - interest, interest };
}
