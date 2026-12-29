// 연봉 계산 — 2025년 기준 4대보험 공제율 + 간이세액표 적용. 로직은
// worklife-dashboard 의 salaryCalculator 와 동기화 (2026-05-09).

// 2025년 기준 공제율
const RATES = {
  NATIONAL_PENSION: 0.045,
  HEALTH_INSURANCE: 0.03545,
  LONG_TERM_CARE_RATE: 0.1295, // 건강보험료의 12.95%
  EMPLOYMENT_INSURANCE: 0.009,
  LOCAL_INCOME_TAX_RATE: 0.1,
  SMALL_COMPANY_TAX_REDUCTION: 0.9,
};

// 국민연금 상한 (2025년: 월 590만원)
const NATIONAL_PENSION_MAX = 5900000;
// 건강보험 상한 (실무상 거의 적용 안 됨 — 안전 가드)
const HEALTH_INSURANCE_MAX = 100000000;

export interface SalaryInput {
  grossYearly: number;
  severanceIncluded: boolean;
  nonTaxYearly: number;
  dependents: number;
  kids8to20: number;
  smeReduction: boolean;
}

export function calcSalary({
  grossYearly,
  severanceIncluded,
  nonTaxYearly,
  dependents,
  kids8to20,
  smeReduction,
}: SalaryInput) {
  // 1. 퇴직금 포함이면 연봉의 1/13 으로 분리 (Dayflow 고유 기능 유지)
  const baseYearly = severanceIncluded
    ? Math.floor((grossYearly * 12) / 13)
    : grossYearly;
  const monthlyGross = Math.max(0, Math.floor(baseYearly / 12));
  const monthlyNonTax = Math.max(0, Math.floor(nonTaxYearly / 12));
  const taxableMonthly = Math.max(0, monthlyGross - monthlyNonTax);

  // 2. 4대 보험 (상한 적용)
  const npBase = Math.min(taxableMonthly, NATIONAL_PENSION_MAX);
  const hiBase = Math.min(taxableMonthly, HEALTH_INSURANCE_MAX);
  const np = Math.floor(npBase * RATES.NATIONAL_PENSION);
  const hi = Math.floor(hiBase * RATES.HEALTH_INSURANCE);
  const ltc = Math.floor(hi * RATES.LONG_TERM_CARE_RATE);
  const ei = Math.floor(taxableMonthly * RATES.EMPLOYMENT_INSURANCE);
  const insurance = np + hi + ltc + ei;

  // 3. 간이세액표 — 4대보험 공제 후 금액 기준 (2025년)
  const afterInsurance = taxableMonthly - insurance;
  let baseIncomeTax = 0;
  if (afterInsurance > 0) {
    if (afterInsurance <= 1060000) {
      baseIncomeTax = afterInsurance * 0.04;
    } else if (afterInsurance <= 2220000) {
      baseIncomeTax = 42400 + (afterInsurance - 1060000) * 0.05;
    } else if (afterInsurance <= 4220000) {
      baseIncomeTax = 100400 + (afterInsurance - 2220000) * 0.07;
    } else if (afterInsurance <= 6220000) {
      baseIncomeTax = 240400 + (afterInsurance - 4220000) * 0.1;
    } else if (afterInsurance <= 10000000) {
      baseIncomeTax = 440400 + (afterInsurance - 6220000) * 0.15;
    } else if (afterInsurance <= 15000000) {
      baseIncomeTax = 1007400 + (afterInsurance - 10000000) * 0.2;
    } else {
      baseIncomeTax = 2007400 + (afterInsurance - 15000000) * 0.25;
    }
  }
  // 부양가족(본인 제외) + 자녀 공제 — 1인당 12,500원
  const depDeduct =
    Math.max(0, dependents - 1) * 12500 + Math.max(0, kids8to20) * 12500;
  let incomeTax = Math.max(0, Math.floor(baseIncomeTax - depDeduct));

  // 4. 중소기업 취업자 소득세 감면 (90%)
  if (smeReduction) {
    const reduction = Math.floor(incomeTax * RATES.SMALL_COMPANY_TAX_REDUCTION);
    incomeTax = incomeTax - reduction;
  }

  // 5. 지방소득세 — 감면 후 소득세의 10%
  const localTax = Math.floor(incomeTax * RATES.LOCAL_INCOME_TAX_RATE);

  const totalDeduct = insurance + incomeTax + localTax;
  const net = monthlyGross - totalDeduct;

  return {
    monthlyGross,
    monthlyNonTax,
    taxableMonthly,
    np,
    hi,
    ltc,
    ei,
    insurance,
    baseIncomeTax: Math.floor(baseIncomeTax),
    incomeTax,
    localTax,
    totalDeduct,
    net,
  };
}

export type SalaryResult = ReturnType<typeof calcSalary>;

/**
 * 월 급여를 실지급액·4대 보험·소득세로 나눈 백분율. 실지급액은 100 에서 나머지를 빼 합을 맞춘다.
 * 나눌 것이 없으면(월 급여나 실지급액이 0 이하) null.
 */
export function salaryShares({ monthlyGross, insurance, incomeTax, localTax, net }: SalaryResult) {
  if (monthlyGross <= 0 || net <= 0) return null;
  const percent = (value: number) => Math.round((value / monthlyGross) * 100);
  const insuranceShare = percent(insurance);
  const taxShare = percent(incomeTax + localTax);
  return { net: 100 - insuranceShare - taxShare, insurance: insuranceShare, tax: taxShare };
}
