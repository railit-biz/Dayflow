import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { PartnerLinks } from "@/components/PartnerLinks";
import { calcLoan, type LoanType } from "@/screens/loan/calculator";
import { LoanConditions } from "@/screens/loan/LoanConditions";
import { LoanSchedule } from "@/screens/loan/LoanSchedule";
import { LoanCalcPage } from "@/screens/loan/LoanSearch";
import { LoanSummary } from "@/screens/loan/LoanSummary";
import { loanShares, payLabel } from "@/screens/loan/loanText";
import { DEFAULT_LOAN_FORM } from "@/screens/loan/useLoanForm";
import { Payslip } from "@/screens/salary/Payslip";
import { calcSalary, salaryShares, type SalaryInput } from "@/screens/salary/salary";
import { SalaryCalcPage } from "@/screens/salary/SalaryCalcPage";
import { SalaryInputs } from "@/screens/salary/SalaryInputs";
import { DEFAULT_SALARY_FORM } from "@/screens/salary/useSalaryForm";

const noop = () => {};
const salary = (patch: Partial<SalaryInput> = {}) => calcSalary({
  grossYearly: 50_000_000, severanceIncluded: false, nonTaxYearly: 2_400_000, dependents: 1, kids8to20: 0, smeReduction: false, ...patch,
});
const loan = (type: LoanType, patch = {}) => calcLoan({ principal: 100_000_000, annualRate: 4.5, months: 120, graceMonths: 0, type, ...patch });

test("연봉 기본값의 실지급액과 공제 내역은 전과 같다", () => {
  const { net, monthlyGross, totalDeduct, np, hi, ltc, ei, baseIncomeTax, incomeTax, localTax } = salary();
  assert.deepEqual(
    { net, monthlyGross, totalDeduct, np, hi, ltc, ei, baseIncomeTax, incomeTax, localTax },
    { net: 3_577_431, monthlyGross: 4_166_666, totalDeduct: 589_235, np: 178_499, hi: 140_618, ltc: 18_210, ei: 35_699, baseIncomeTax: 196_554, incomeTax: 196_554, localTax: 19_655 },
  );
});

test("급여 비율은 합이 100 이고 월급이 없으면 나누지 않는다", () => {
  assert.deepEqual(salaryShares(salary()), { net: 86, insurance: 9, tax: 5 });
  for (const grossYearly of [1_000_000, 24_000_000, 87_654_321, 300_000_000]) {
    const shares = salaryShares(salary({ grossYearly }));
    assert.ok(shares);
    assert.equal(shares.net + shares.insurance + shares.tax, 100);
  }
  assert.equal(salaryShares(salary({ grossYearly: 0 })), null);
});

test("급여명세서는 막대를 문장으로도 알리고 금액에 ₩ 만 붙인다", () => {
  const view = render(h(Payslip, { result: salary() }));
  assert.equal(view.get("img").name, "월 급여 중 실지급액 86%, 4대 보험 9%, 소득세 5%");
  assert.match(view.get("region", "급여명세서").text, /실지급액 ₩3,577,431.*공제총액 −₩589,235/);
  assert.deepEqual(view.all("heading").map((item) => item.name), ["급여명세서", "공제내역", "4대 보험", "소득세"]);
  assert.doesNotMatch(view.text, /\d원/);
});

test("월급이 0 이면 막대 없이 ₩0 을 보인다", () => {
  const view = render(h(Payslip, { result: salary({ grossYearly: 0 }) }));
  assert.equal(view.all("img").length, 0);
  assert.match(view.text, /실지급액 ₩0/);
});

test("연봉 입력은 월급으로 바꾸면 이름과 값이 바뀌고 최소 인원에서 줄이기가 막힌다", () => {
  const yearly = render(h(SalaryInputs, { form: DEFAULT_SALARY_FORM, onChange: noop }));
  assert.equal(yearly.field("연봉").attrs.value, "50,000,000");
  assert.equal(yearly.description(yearly.field("비과세액 (연간 총액)")), "월 200,000원");
  assert.ok("disabled" in yearly.get("button", "부양가족수 줄이기").attrs);
  assert.ok(!("disabled" in yearly.get("button", "자녀수 늘리기").attrs));
  assert.equal(yearly.get("group", "퇴직금").role, "group");
  const monthly = render(h(SalaryInputs, { form: { ...DEFAULT_SALARY_FORM, mode: "monthly", grossYearly: 50_000_001 }, onChange: noop }));
  assert.equal(monthly.field("월급").attrs.value, "4,166,667");
});

test("계산기는 PC 와 모바일 모두 제목이 하나이고 모바일에만 뒤로 버튼이 있다", () => {
  for (const [Page, title] of [[SalaryCalcPage, "연봉 계산기"], [LoanCalcPage, "대출 이자 계산기"]] as const) {
    for (const onBack of [undefined, noop]) {
      const view = render(h(Page, { onBack }));
      assert.deepEqual(view.all("heading").filter((item) => item.tag === "h1").map((item) => item.name), [title]);
      assert.equal(view.all("button", "뒤로").length, onBack ? 1 : 0);
      assert.equal(view.all("region").at(-1)?.name, "제휴 서비스 추천");
    }
  }
});

test("대출 첫 배지는 상환 방식과 거치기간을 따른다", () => {
  assert.equal(payLabel("equal-payment", 0), "고정 납입액");
  assert.equal(payLabel("equal-payment", 6), "거치 종료 후 고정 납입액");
  assert.equal(payLabel("equal-principal", 6), "원금 상환 첫 회 납입액");
  assert.equal(payLabel("balloon", 0), "월 이자");
});

test("상환 요약은 기본값의 금액과 비율을 그대로 보인다", () => {
  const view = render(h(LoanSummary, { result: loan("equal-payment"), type: "equal-payment", rate: 4.5, totalMonths: 120, appliedGrace: 0 }));
  assert.equal(view.get("img").name, "총 상환액 중 원금 80%, 이자 20%");
  for (const text of ["₩1,036,384", "₩24,366,093", "₩124,366,093", "연이율 4.5%", "총 120개월"]) assert.ok(view.text.includes(text), text);
  assert.doesNotMatch(view.text, /거치/);
});

test("이자율이 0 이면 막대는 원금뿐이고, 갚을 돈이 없으면 막대를 그리지 않는다", () => {
  assert.deepEqual(loanShares(loan("equal-payment", { annualRate: 0 })), { principal: 100, interest: 0 });
  const view = render(h(LoanSummary, { result: loan("balloon", { principal: 0 }), type: "balloon", rate: 4.5, totalMonths: 120, appliedGrace: 3 }));
  assert.equal(view.all("img").length, 0);
  assert.match(view.text, /거치 3개월/);
});

test("거치기간이 너무 길면 줄여서 계산했다고 알린다", () => {
  const props = { form: { ...DEFAULT_LOAN_FORM, years: 1, grace: 12 }, onChange: noop };
  const capped = render(h(LoanConditions, { ...props, appliedGrace: 11 }));
  assert.match(capped.description(capped.get("spinbutton", "거치기간 (개월)")), /11개월로 계산했어요/);
  const normal = render(h(LoanConditions, { ...props, form: { ...DEFAULT_LOAN_FORM, years: 50 }, appliedGrace: 0 }));
  assert.equal(normal.description(normal.get("spinbutton", "거치기간 (개월)")), "거치기간 동안에는 이자만 내요");
  assert.ok("disabled" in normal.get("button", "기간 (년) 1년 늘리기").attrs);
});

test("상환 일정은 처음 8회만 보이고 펼치면 모두 보인다", () => {
  const { schedule } = loan("equal-payment");
  const closed = render(h(LoanSchedule, { schedule, showAll: false, onToggle: noop }));
  assert.equal(closed.all("rowheader").length, 8);
  assert.equal(closed.get("button").name, "총 120개월 모두 보기");
  assert.equal(closed.get("region", "회차별 납입 내역").attrs.tabindex, "0");
  assert.match(closed.all("row")[1].text, /1회 ₩1,036,384 ₩661,384 ₩375,000 ₩99,338,616/);
  const opened = render(h(LoanSchedule, { schedule, showAll: true, onToggle: noop }));
  assert.equal(opened.all("rowheader").length, 120);
  assert.equal(opened.get("button").attrs["aria-expanded"], "true");
});

test("상환 일정이 비면 표 대신 안내를 보인다", () => {
  const view = render(h(LoanSchedule, { schedule: [], showAll: false, onToggle: noop }));
  assert.match(view.get("status").text, /대출 금액과 기간을 입력하면/);
  assert.equal(view.all("table").length, 0);
});

test("제휴 링크는 광고 표시와 수수료 고지를 빼지 않는다", () => {
  for (const surface of ["loan", "salary"] as const) {
    const view = render(h(PartnerLinks, { surface, title: "제목" }));
    assert.match(view.text, /^제목 ?광고/);
    assert.match(view.text, /제휴 수수료를 받을 수 있어요/);
    assert.equal(view.get("heading").tag, "h2");
    for (const link of view.all("link")) assert.equal(link.attrs.rel, "sponsored noopener noreferrer");
  }
});
