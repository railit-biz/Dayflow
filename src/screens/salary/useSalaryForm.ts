import { useMemo, useState } from "react";
import { calcSalary } from "./salary";

export type SalaryMode = "yearly" | "monthly";
export type Severance = "separate" | "included";

export interface SalaryForm {
  mode: SalaryMode;
  /** 월급으로 적어도 연봉으로 바꿔 담는다. 오가도 원 단위가 달라지지 않는다. */
  grossYearly: number;
  severance: Severance;
  nonTaxYearly: number;
  dependents: number;
  kids: number;
  sme: boolean;
}

export const DEFAULT_SALARY_FORM: SalaryForm = {
  mode: "yearly",
  grossYearly: 50_000_000,
  severance: "separate",
  nonTaxYearly: 2_400_000,
  dependents: 1,
  kids: 0,
  sme: false,
};

/** 연봉 계산기의 입력과 계산 결과. PC·모바일이 같이 쓴다. */
export function useSalaryForm() {
  const [form, setForm] = useState(DEFAULT_SALARY_FORM);
  const { grossYearly, severance, nonTaxYearly, dependents, kids, sme } = form;
  const result = useMemo(
    () => calcSalary({
      grossYearly,
      severanceIncluded: severance === "included",
      nonTaxYearly,
      dependents,
      kids8to20: kids,
      smeReduction: sme,
    }),
    [grossYearly, severance, nonTaxYearly, dependents, kids, sme],
  );
  return {
    form,
    result,
    change: (patch: Partial<SalaryForm>) => setForm((prev) => ({ ...prev, ...patch })),
    reset: () => setForm(DEFAULT_SALARY_FORM),
  };
}
