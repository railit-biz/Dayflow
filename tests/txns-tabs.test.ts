import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { BudgetForm } from "@/screens/txns/tabs/BudgetForm";
import { BudgetList } from "@/screens/txns/tabs/BudgetList";
import { CandidateCard } from "@/screens/txns/tabs/CandidateCard";
import { CategoryRulesCard } from "@/screens/txns/tabs/CategoryRulesCard";
import { GoalForm } from "@/screens/txns/tabs/GoalForm";
import { GoalList } from "@/screens/txns/tabs/GoalList";
import { LimitCard } from "@/screens/txns/tabs/ManageCard";
import { RepeatCard } from "@/screens/txns/tabs/RepeatCard";
import { RepeatForm } from "@/screens/txns/tabs/RepeatForm";
import type { CategoryForm } from "@/screens/txns/useCategoryForm";
import type { GoalForm as GoalFormState } from "@/screens/txns/useGoalForm";
import type { RuleForm } from "@/screens/txns/useRuleForm";
import { budgetRows, repeatRows, type LedgerRule } from "@/lib/ledger-rules";
import { goalRows, type SavingsGoal } from "@/lib/savings";

const noop = () => {};
const no = async () => false;
const rule = (id: string, change: Partial<LedgerRule> = {}): LedgerRule =>
  ({ id, kind: "budget", category: id, label: id, amount: 80_000, billing_day: 1, next_month: "2027-01-01", ...change });

const ruleForm = (change: Partial<RuleForm> = {}): RuleForm => ({
  type: "out", label: "", category: "식비", amount: "", day: 23, categories: ["식비", "외식"], editing: undefined, invalid: null,
  busy: false, pro: false, count: 0, full: false, firstDate: "2026-12-23",
  setLabel: noop, setCategory: noop, setDay: noop, reset: noop, setType: noop, setAmount: noop, edit: noop, submit: no, remove: no, ...change,
});

test("예산 목록은 정상·거의 다 씀·초과·멈춤을 글과 막대로 알린다", () => {
  const rules = [rule("식비", { amount: 350_000 }), rule("쇼핑", { amount: 200_000 }), rule("외식"), rule("카페")];
  const rows = budgetRows(rules, new Map([["식비", 194_100], ["쇼핑", 195_800], ["외식", 92_600]]), false);
  const view = render(h(BudgetList, { rows, state: "ready", pro: false, busy: false, editingId: "쇼핑", onEdit: noop, onRemove: noop }));
  const bars = view.all("progressbar");
  assert.deepEqual(bars.map((bar) => bar.name), ["식비 예산 사용률", "쇼핑 예산 사용률", "외식 예산 사용률"]);
  assert.deepEqual(bars.map((bar) => bar.attrs["aria-valuetext"]),
    ["55% 사용, ₩155,900 남음", "98% 사용, ₩4,200 남음", "116% 사용, ₩12,600 초과"]);
  assert.match(view.text, /4 \/ 3개/);
  assert.match(view.text, /거의 다 썼어요/);
  assert.match(view.text, /무료 한도 초과로 중지됨/);
  assert.ok("disabled" in view.get("button", "쇼핑 금액 수정 중").attrs);
  assert.ok("disabled" in view.get("button", "카페 금액 수정").attrs);
  assert.ok(!("disabled" in view.get("button", "카페 예산 삭제").attrs));
});

test("예산에 딱 맞게 쓰면 초과라고 하지 않는다", () => {
  const rows = budgetRows([rule("외식")], new Map([["외식", 80_000]]), true);
  const view = render(h(BudgetList, { rows, state: "ready", pro: true, busy: false, onEdit: noop, onRemove: noop }));
  assert.equal(view.get("progressbar").attrs["aria-valuetext"], "100% 사용, 예산을 다 썼어요");
  assert.doesNotMatch(view.text, /초과/);
});

test("예산 목록은 불러오는 중·빈 목록·실패를 구분한다", () => {
  const view = (state: ComponentProps<typeof BudgetList>["state"]) =>
    render(h(BudgetList, { rows: [], state, pro: false, busy: false, onEdit: noop, onRemove: noop }));
  assert.equal(view("loading").get("status").text, "예산을 불러오고 있어요…");
  assert.match(view("empty").text, /아직 등록한 예산이 없어요/);
  assert.doesNotMatch(view("failed").text, /아직|불러오고/);
});

test("예산 폼은 추가와 수정에 필요한 칸만 보인다", () => {
  const props = { spent: 195_800, onSubmit: noop, onCancel: noop };
  const add = render(h(BudgetForm, { ...props, form: ruleForm({ invalid: { field: "amount", message: "금액을 적어 주세요." } }) }));
  assert.equal(add.get("region").name, "예산 추가");
  assert.equal(add.description(add.field("금액")), "금액을 적어 주세요.");
  assert.equal(add.field("거래 분류").tag, "select");
  const edit = render(h(BudgetForm, { ...props, form: ruleForm({ editing: rule("쇼핑"), amount: "200000" }) }));
  assert.equal(edit.field("쇼핑 새 금액").attrs.value, "200,000");
  assert.match(edit.text, /이번 달에 ₩195,800을 썼어요/);
  assert.deepEqual(edit.all("button").map((button) => button.name), ["취소", "금액 저장"]);
});

test("한도 안내는 Pro 안내로 이어진다", () => {
  const view = render(h(LimitCard, { title: "예산 더 추가하기", children: "무료 한도에 도달했어요." }));
  assert.equal(view.get("link", "Pro 살펴보기").attrs.href, "/dashboard/settings?tab=account");
});

const goal = (id: string, saved: number, deadline: string): SavingsGoal => ({ id, name: id, target: 1_500_000, saved, deadline });
const goals = [goal("여행", 930_000, "2027-05-31"), goal("노트북", 1_500_000, "2026-12-31"), goal("비상금", 1, "2026-12-01")];

test("저축 목표 목록은 필요한 금액·달성·기한 지남·보관을 적는다", () => {
  const view = render(h(GoalList, {
    rows: goalRows(goals, "2026-12-23", false), state: "ready", pro: false, busy: false,
    onEdit: noop, onRemove: noop, onAskRemove: noop,
  }));
  assert.equal(view.get("progressbar", "여행 달성률").attrs["aria-valuetext"], "62%");
  assert.match(view.text, /₩570,000 남음 · 매월 ₩95,000 필요/);
  assert.match(view.text, /목표 달성!/);
  assert.match(view.text, /기한 지남 · ₩1,499,999 남음/);
  assert.match(view.text, /2027\.05\.31까지/);
  assert.equal(view.all("button", /목표 수정$/).filter((button) => "disabled" in button.attrs).length, 2);
});

test("목표 폼은 고칠 때 모은 금액을 먼저 놓고, 오류가 있으면 저장을 막는다", () => {
  const form: GoalFormState = {
    rows: [], values: { name: "여행", target: "1500000", saved: "930000", deadline: "2027-05-31" }, editing: goals[0],
    message: "", busy: false, error: "", pro: false, full: true, minDeadline: "2026-12-23",
    set: noop, reset: noop, edit: noop, retry: async () => {}, submit: no, remove: no,
  };
  const edit = render(h(GoalForm, { form, onSubmit: noop, onCancel: noop }));
  assert.deepEqual(edit.all("textbox").map((input) => input.name), ["모은 금액", "목표 금액", "목표 이름", "목표일"]);
  assert.equal(edit.field("모은 금액").attrs.value, "930,000");
  assert.equal(edit.field("목표일").attrs.min, "2026-12-23");
  const add = render(h(GoalForm, { form: { ...form, editing: undefined, error: "오류", message: "확인해 주세요." }, onSubmit: noop, onCancel: noop }));
  assert.deepEqual(add.all("textbox").map((input) => input.name), ["목표 이름", "목표 금액", "모은 금액", "목표일"]);
  assert.equal(add.get("alert").text, "확인해 주세요.");
  assert.ok("disabled" in add.get("button", "목표 추가").attrs);
});

test("반복 거래는 표로 보이고, 없으면 표를 그리지 않는다", () => {
  const rows = repeatRows([
    rule("월급", { kind: "in", category: "월급", amount: 3_650_000, billing_day: 10 }),
    rule("헬스장", { kind: "out", category: "건강", amount: 89_000 }), rule("a", { kind: "out" }), rule("b", { kind: "out" }),
  ], false);
  const props = { pro: false, busy: false, onEdit: noop, onRemove: noop };
  const view = render(h(RepeatCard, { ...props, rows, state: "ready", editingId: "헬스장" }));
  const table = view.get("table", "반복 거래");
  assert.match(table.text, /10일 2027\.01\.10 \+₩3,650,000/);
  assert.match(table.text, /−₩89,000/);
  assert.match(table.text, /무료 한도 초과로 중지됨/);
  assert.equal(view.get("button", "월급 삭제").attrs["aria-expanded"], "false");
  assert.ok("disabled" in view.get("button", "헬스장 금액 수정 중").attrs);
  assert.equal(render(h(RepeatCard, { ...props, rows: [], state: "empty" })).all("table").length, 0);
});

test("반복 거래 폼은 추가·수정·한도 도달을 구분한다", () => {
  const view = (change: Partial<RuleForm>) => render(h(RepeatForm, { form: ruleForm(change), onSubmit: noop, onCancel: noop }));
  const add = view({ invalid: { field: "label", message: "거래명을 적어 주세요." } });
  assert.match(add.text, /첫 기록 2026\.12\.23/);
  assert.equal(add.description(add.field("거래명")), "거래명을 적어 주세요.");
  assert.equal(add.field("금액").attrs["aria-invalid"], undefined);
  const edit = view({ full: true, editing: rule("헬스장", { kind: "out" }) });
  assert.equal(edit.get("heading").name, "헬스장 금액 수정");
  assert.deepEqual(edit.all("textbox").map((input) => input.name), ["헬스장 새 금액"]);
  const full = view({ full: true });
  assert.equal(full.all("button").length, 0);
  assert.match(full.text, /무료 한도에 도달했어요/);
});

test("정기결제 후보는 예상일과 등록 결과를 알리고 Pro 에게 연간 예상을 더한다", () => {
  const item = { label: "넷플릭스", amount: 17_000, category: "구독", day: 5, dates: ["2026-12-05", "2026-11-05", "2026-10-05"],
    nextMonth: "2027-01-01", subCategory: "엔터테인먼트", nextDate: "2027-01-05" };
  const props = { candidates: [item], status: "", busy: false, pro: false, full: false, onSubscribe: noop, onRepeat: noop };
  const free = render(h(CandidateCard, props));
  assert.equal(free.get("heading").attrs.id, "payment-suggestions");
  assert.match(free.text, /1건/);
  assert.match(free.text, /매월 5일 예상 · 다음 2027\.01\.05/);
  assert.doesNotMatch(free.text, /연간 예상/);
  assert.equal(free.all("button", "넷플릭스 등록 방법 선택").length, 1);
  assert.match(render(h(CandidateCard, { ...props, pro: true })).text, /연간 예상 ₩204,000/);
  const done = render(h(CandidateCard, { ...props, candidates: [], status: "등록했어요." }));
  assert.equal(done.get("status").text, "등록했어요.");
  assert.equal(done.all("list").length, 0);
});

test("자동 분류는 규칙·중지·오류와 이미 있는 상대방을 알린다", () => {
  const form: CategoryForm = {
    rows: [{ rule: { id: "1", kind: "out", party: "이마트", category: "식비" }, stopped: false },
      { rule: { id: "2", kind: "in", party: "회사", category: "월급" }, stopped: true }],
    kind: "out", party: "이마트", category: "식비", busy: false, error: "저장하지 못했어요.", pro: false,
    options: ["식비"], exists: true, full: true,
    setParty: noop, setCategory: noop, setKind: noop, submit: no, remove: no,
  };
  const view = render(h(CategoryRulesCard, { form, onSubmit: noop, onRemove: noop }));
  assert.match(view.text, /2 \/ 5개/);
  assert.match(view.text, /수입 · 무료 한도 초과로 중지됨/);
  assert.equal(view.get("alert").text, "저장하지 못했어요.");
  assert.equal(view.all("button", "분류 변경").length, 1);
  assert.equal(view.all("button", "이마트 지출 규칙 삭제").length, 1);
  assert.equal(view.all("link", "Pro 살펴보기").length, 1);
});
