import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { budgetRows, repeatRows, type LedgerRule } from "@/lib/ledger-rules";
import { goalRows, type SavingsGoal } from "@/lib/savings";
import { BudgetList } from "@/screens/mobile/tabs/ledger/BudgetList";
import { CandidateList } from "@/screens/mobile/tabs/ledger/CandidateList";
import { CategoryRuleList } from "@/screens/mobile/tabs/ledger/CategoryRuleList";
import { GoalList } from "@/screens/mobile/tabs/ledger/GoalList";
import { AmountForm, BudgetForm, CategoryForm, GoalForm, RepeatForm } from "@/screens/mobile/tabs/ledger/InlineForms";
import { AddButton, LimitRow } from "@/screens/mobile/tabs/ledger/Panel";
import { RepeatList } from "@/screens/mobile/tabs/ledger/RepeatList";
import type { CategoryForm as CategoryFormState } from "@/screens/txns/useCategoryForm";
import type { GoalForm as GoalFormState } from "@/screens/txns/useGoalForm";
import type { RuleForm } from "@/screens/txns/useRuleForm";

const noop = () => {};
const no = async () => false;
const actions = { onSubmit: noop, onCancel: noop };
const rule = (id: string, change: Partial<LedgerRule> = {}): LedgerRule =>
  ({ id, kind: "budget", category: id, label: id, amount: 80_000, billing_day: 1, next_month: "2027-01-01", ...change });
const ruleForm = (change: Partial<RuleForm> = {}): RuleForm => ({
  type: "out", label: "", category: "식비", amount: "", day: 23, categories: ["식비", "외식"], editing: undefined, invalid: null,
  busy: false, pro: false, count: 0, full: false, firstDate: "2026-12-23",
  setLabel: noop, setCategory: noop, setDay: noop, reset: noop, setType: noop, setAmount: noop, edit: noop, submit: no, remove: no, ...change,
});

test("예산은 정상·거의 다 씀·초과·멈춤을 알리고 고치는 항목 안에 폼을 편다", () => {
  const rules = [rule("식비", { amount: 350_000 }), rule("쇼핑", { amount: 200_000 }), rule("외식"), rule("카페")];
  const spending = new Map([["식비", 194_100], ["쇼핑", 170_000], ["외식", 92_600]]);
  const view = render(h(BudgetList, {
    rows: budgetRows(rules, spending, false), state: "ready", pro: false, busy: false, editingId: "쇼핑",
    editForm: h(AmountForm, { ...actions, form: ruleForm({ editing: rules[1], amount: "200000" }) }), onEdit: noop, onRemove: noop,
  }));
  assert.deepEqual(view.all("progressbar").map((bar) => bar.attrs["aria-valuetext"]),
    ["55% 사용, ₩155,900 남음", "85% 사용, ₩30,000 남음", "116% 사용, ₩12,600 초과"]);
  assert.match(view.text, /4 \/ 3개.*거의 다 썼어요.*무료 한도 초과로 중지됨/);
  const items = view.all("listitem");
  assert.match(items[1].text, /쇼핑 새 금액.*취소.*금액 저장/);
  assert.equal(view.field("쇼핑 새 금액").attrs.value, "200,000");
  assert.equal(view.all("button", "쇼핑 금액 수정").length, 0);
  view.get("button", "식비 예산 삭제");
  assert.ok("disabled" in view.get("button", "카페 금액 수정").attrs);
  assert.ok(!("disabled" in view.get("button", "카페 예산 삭제").attrs));
});

test("예산에 딱 맞게 쓰면 초과라고 하지 않는다", () => {
  const rows = budgetRows([rule("외식")], new Map([["외식", 80_000]]), true);
  const view = render(h(BudgetList, { rows, state: "ready", pro: true, busy: false, onEdit: noop, onRemove: noop }));
  assert.equal(view.get("progressbar").attrs["aria-valuetext"], "100% 사용, 예산을 다 썼어요");
  assert.doesNotMatch(view.text, /초과/);
});

test("목록은 불러오는 중·빈 목록·실패를 구분한다", () => {
  const view = (state: ComponentProps<typeof BudgetList>["state"]) =>
    render(h(BudgetList, { rows: [], state, pro: false, busy: false, onEdit: noop, onRemove: noop }));
  assert.equal(view("loading").get("status").text, "예산을 불러오고 있어요…");
  assert.match(view("empty").text, /아직 등록한 예산이 없어요/);
  assert.doesNotMatch(view("failed").text, /아직|불러오고/);
});

test("추가 버튼과 한도 안내", () => {
  render(h(AddButton, { label: "예산 추가", busy: false, onClick: noop })).get("button", "예산 추가");
  const props = { title: "예산 더 추가하기", children: "무료 한도에 도달했어요." };
  assert.equal(render(h(LimitRow, { ...props, onUpgrade: noop })).get("button", /예산 더 추가하기/).attrs["aria-haspopup"], "dialog");
  assert.equal(render(h(LimitRow, props)).get("link").attrs.href, "/dashboard/settings?tab=account");
});

test("예산·반복 거래 폼은 틀린 칸과 첫 기록일을 알린다", () => {
  const budget = render(h(BudgetForm, { ...actions, form: ruleForm({ invalid: { field: "amount", message: "금액을 적어 주세요." } }) }));
  assert.equal(budget.description(budget.field("금액")), "금액을 적어 주세요.");
  assert.deepEqual(budget.all("button").map((button) => button.name), ["취소", "예산 추가"]);
  const repeat = render(h(RepeatForm, { ...actions, form: ruleForm({ invalid: { field: "label", message: "거래명을 적어 주세요." } }) }));
  assert.equal(repeat.description(repeat.field("거래명")), "거래명을 적어 주세요.");
  assert.equal(repeat.field("금액").attrs["aria-invalid"], undefined);
  assert.equal(repeat.description(repeat.field("매월 기록일")), "첫 기록 2026.12.23");
  repeat.get("button", "반복 등록");
});

const goal = (id: string, saved: number, deadline: string): SavingsGoal => ({ id, name: id, target: 1_500_000, saved, deadline });
const goals = [goal("여행", 930_000, "2027-05-31"), goal("노트북", 1_500_000, "2026-12-31"), goal("비상금", 1, "2026-12-01")];

test("저축 목표는 필요한 금액·달성·기한 지남·보관을 적는다", () => {
  const view = render(h(GoalList, {
    rows: goalRows(goals, "2026-12-23", false), state: "ready", pro: false, busy: false, onEdit: noop, onRemove: noop, onAskRemove: noop,
  }));
  assert.equal(view.get("progressbar", "여행 달성률").attrs["aria-valuetext"], "62%");
  assert.match(view.text, /2027\.05\.31까지.*₩570,000 남음 · 매월 ₩95,000 필요.*목표 달성!.*기한 지남 · ₩1,499,999 남음/);
  assert.equal(view.text.match(/무료 한도 초과로 보관 중/g)?.length, 2);
  assert.equal(view.all("button", /목표 수정$/).filter((button) => "disabled" in button.attrs).length, 2);
  assert.ok(!("disabled" in view.get("button", "비상금 삭제").attrs));
});

test("목표 폼은 고칠 때 모은 금액이 먼저고, 오류가 있으면 저장을 막는다", () => {
  const form: GoalFormState = {
    rows: [], values: { name: "여행", target: "1500000", saved: "930000", deadline: "2027-05-31" }, editing: goals[0],
    message: "", busy: false, error: "", pro: false, full: true, minDeadline: "2026-12-23",
    set: noop, reset: noop, edit: noop, retry: async () => {}, submit: no, remove: no,
  };
  const edit = render(h(GoalForm, { ...actions, form }));
  assert.deepEqual(edit.all("textbox").map((input) => input.name), ["모은 금액", "목표 이름", "목표 금액", "목표일"]);
  assert.equal(edit.field("모은 금액").attrs.value, "930,000");
  assert.equal(edit.field("목표일").attrs.type, "date");
  const add = render(h(GoalForm, { ...actions, form: { ...form, editing: undefined, error: "오류", message: "확인해 주세요." } }));
  assert.deepEqual(add.all("textbox").map((input) => input.name), ["목표 이름", "목표 금액", "모은 금액", "목표일"]);
  assert.equal(add.get("alert").text, "확인해 주세요.");
  assert.ok("disabled" in add.get("button", "목표 추가").attrs);
});

test("반복 거래는 기록일과 다음 기록, 중지를 적는다", () => {
  const rows = repeatRows([
    rule("월급", { kind: "in", amount: 3_650_000, billing_day: 10 }), rule("헬스장", { kind: "out", category: "건강" }),
    rule("a", { kind: "out" }), rule("b", { kind: "out" }),
  ], false);
  const view = render(h(RepeatList, { rows, state: "ready", pro: false, busy: false, onEdit: noop, onRemove: noop }));
  const items = view.all("listitem");
  assert.match(items[0].text, /매월 10일 · 다음 기록 2027\.01\.10\s*\+₩3,650,000/);
  assert.match(items[1].text, /건강 · 매월 1일.*−₩80,000/);
  assert.match(items[3].text, /무료 한도 초과로 중지됨/);
  assert.doesNotMatch(items[3].text, /다음 기록/);
  view.get("button", "월급 반복 삭제");
});

test("정기결제 후보는 예상일과 등록 결과를 알리고 Pro 에게 연간 예상을 더한다", () => {
  const item = { label: "넷플릭스", amount: 17_000, category: "구독", day: 5, dates: ["2026-12-05", "2026-11-05", "2026-10-05"],
    nextMonth: "2027-01-01", subCategory: "엔터테인먼트", nextDate: "2027-01-05" };
  const props = { candidates: [item], status: "", busy: false, pro: false, full: false, onSubscribe: noop, onRepeat: noop };
  const free = render(h(CandidateList, props));
  assert.equal(free.get("heading").attrs.id, "payment-suggestions");
  assert.match(free.text, /1건.*매월 5일 예상 · 다음 2027\.01\.05\s*₩17,000\s*등록/);
  assert.doesNotMatch(free.text, /연간 예상/);
  assert.equal(free.get("button", "넷플릭스 등록 방법 선택").attrs["aria-expanded"], "false");
  assert.match(render(h(CandidateList, { ...props, pro: true })).text, /연간 예상 ₩204,000/);
  const done = render(h(CandidateList, { ...props, candidates: [], status: "등록했어요." }));
  assert.equal(done.get("status").text, "등록했어요.");
  assert.equal(done.all("list").length, 0);
});

test("자동 분류는 규칙과 중지를 알리고, 이미 있는 상대방이면 분류만 바꾼다", () => {
  const form: CategoryFormState = {
    rows: [{ rule: { id: "1", kind: "out", party: "이마트", category: "식비" }, stopped: false },
      { rule: { id: "2", kind: "in", party: "회사", category: "월급" }, stopped: true }],
    kind: "out", party: "이마트", category: "식비", busy: false, error: "", pro: false, options: ["식비"], exists: true, full: false,
    setParty: noop, setCategory: noop, setKind: noop, submit: no, remove: no,
  };
  const view = render(h(CategoryRuleList, { ...form, state: "ready", onRemove: noop }));
  assert.match(view.text, /2 \/ 5개.*이마트\s*지출\s*식비\s*삭제.*수입 · 무료 한도 초과로 중지됨/);
  view.get("button", "이마트 지출 규칙 삭제");
  render(h(CategoryForm, { ...actions, form })).get("button", "분류 변경");
  render(h(CategoryForm, { ...actions, form: { ...form, exists: false } })).get("button", "규칙 추가");
});
