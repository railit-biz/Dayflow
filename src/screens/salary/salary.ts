// 연봉 계산 — 4대 보험 근로자 부담분 + 간이세액표를 단순화한 소득세.
// 요율은 해마다 바뀐다. 아래 값은 2027-01-01 에 공식 자료로 확인했다. 올릴 때 RATE_YEAR 와 출처를 함께 고친다.

/** 화면에 적는 요율 기준 연도. */
export const RATE_YEAR = 2027;

/** 근로자가 내는 비율. */
export const RATES = {
  // 전체 10% 의 절반. 국민연금법 부칙(법률 제20903호) 제4조가 2033년까지 해마다 올린다. https://www.law.go.kr/법령/국민연금법
  NATIONAL_PENSION: 0.05,
  // 전체 7.19% 의 절반. https://www.korea.kr/news/policyNewsView.do?newsId=156780681
  HEALTH_INSURANCE: 0.03595,
  // 건강보험료의 13.90%. https://www.korea.kr/briefing/pressReleaseView.do?newsId=156787374
  LONG_TERM_CARE_RATE: 0.139,
  // 실업급여 2.0% 의 절반. https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=20490
  EMPLOYMENT_INSURANCE: 0.01,
  LOCAL_INCOME_TAX_RATE: 0.1,
  SMALL_COMPANY_TAX_REDUCTION: 0.9,
};

// 국민연금 기준소득월액 상한. 2026년 7월분부터 2027년 6월분까지이고, 2027년 7월에 다시 바뀐다.
// https://www.law.go.kr/admRulLsInfoP.do?admRulSeq=2100000274228
const NATIONAL_PENSION_MAX = 6_590_000;
// 건강보험 상한 (실무상 거의 적용 안 됨 — 안전 가드)
const HEALTH_INSURANCE_MAX = 100000000;

/** 8세 이상 20세 이하 자녀 공제(월). 소득세법 시행령 별표2, 2026-02-27 개정. https://www.law.go.kr/LSW/flDownload.do?flSeq=164357181&bylClsCd=110201 */
function childDeduction(kids: number): number {
  if (kids <= 0) return 0;
  return kids === 1 ? 20_830 : 45_830 + (kids - 2) * 33_330;
}

/** 비율을 곱해 원 미만을 버린다. 곱셈 오차로 1원이 줄지 않게 먼저 다듬는다. */
const share = (base: number, rate: number) => Math.floor(Number((base * rate).toFixed(4)));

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
  const np = share(npBase, RATES.NATIONAL_PENSION);
  const hi = share(hiBase, RATES.HEALTH_INSURANCE);
  const ltc = share(hi, RATES.LONG_TERM_CARE_RATE);
  const ei = share(taxableMonthly, RATES.EMPLOYMENT_INSURANCE);
  const insurance = np + hi + ltc + ei;

  // 3. 소득세 — 간이세액표를 단순화한 추정식. 4대 보험을 뺀 금액을 기준으로 한다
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
  // 부양가족(본인 제외)은 1인당 12,500원으로 어림하고, 자녀는 간이세액표의 공제액을 뺀다
  const depDeduct = Math.max(0, dependents - 1) * 12500 + childDeduction(kids8to20);
  let incomeTax = Math.max(0, Math.floor(baseIncomeTax - depDeduct));

  // 4. 중소기업 취업자 소득세 감면 (90%)
  if (smeReduction) {
    const reduction = Math.floor(incomeTax * RATES.SMALL_COMPANY_TAX_REDUCTION);
    incomeTax = incomeTax - reduction;
  }

  // 5. 지방소득세 — 감면 후 소득세의 10%
  const localTax = share(incomeTax, RATES.LOCAL_INCOME_TAX_RATE);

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
