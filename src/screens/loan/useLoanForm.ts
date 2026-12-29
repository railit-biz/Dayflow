import { useMemo, useState } from "react";
import { calcLoan, maxGrace, type LoanType } from "./calculator";

export interface LoanForm {
  principal: number;
  rate: number;
  years: number;
  extraMonths: number;
  grace: number;
  type: LoanType;
}

export const DEFAULT_LOAN_FORM: LoanForm = {
  principal: 100_000_000,
  rate: 4.5,
  years: 10,
  extraMonths: 0,
  grace: 0,
  type: "equal-payment",
};

/** 대출 계산기의 입력과 계산 결과. PC·모바일이 같이 쓴다. */
export function useLoanForm() {
  const [form, setForm] = useState(DEFAULT_LOAN_FORM);
  const { principal, rate, years, extraMonths, grace, type } = form;
  const totalMonths = years * 12 + extraMonths;
  const result = useMemo(
    () => calcLoan({ principal, annualRate: rate, months: totalMonths, graceMonths: grace, type }),
    [principal, rate, totalMonths, grace, type],
  );
  return {
    form,
    result,
    totalMonths,
    /** 실제로 계산에 쓴 거치기간. 전체 기간보다 길게 적으면 줄어든다. */
    appliedGrace: Math.min(grace, maxGrace(totalMonths)),
    change: (patch: Partial<LoanForm>) => setForm((prev) => ({ ...prev, ...patch })),
  };
}
