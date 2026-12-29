import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import type { ModalAction } from "@/components/ModalActions";
import { parseQuickTxn } from "@/lib/txn-parse";
import { quickEntryCheck, quickToForm } from "@/screens/ledger/quickEntry";
import { TxnModalForm } from "@/screens/ledger/TxnModalForm";
import { TxnModalQuick } from "@/screens/ledger/TxnModalQuick";

const noop = () => {};
const now = new Date(2026, 11, 23, 9, 30);
const action = (over: Partial<ModalAction> = {}): ModalAction =>
  ({ busy: false, error: "", run: async () => {}, close: noop, clearError: noop, ...over });
const parse = (text: string) => parseQuickTxn(text, "out", now);

const quick = (text: string, over: Partial<Parameters<typeof TxnModalQuick>[0]> = {}) => {
  const parsed = text ? parse(text) : null;
  return render(h(TxnModalQuick, {
    action: action(), type: "out", text, parsed, frequent: [], ...quickEntryCheck(parsed),
    edit: noop, pick: noop, changeType: noop, save: noop, openForm: noop, ...over,
  }));
};

test("한 줄을 저장할 수 있는지와 못 하는 이유를 정한다", () => {
  assert.deepEqual(quickEntryCheck(null), { canSave: false, problem: "" });
  assert.deepEqual(quickEntryCheck(parse("점심 8000")), { canSave: true, problem: "" });
  assert.deepEqual(quickEntryCheck(parse("점심")), { canSave: false, problem: "" });
  assert.deepEqual(quickEntryCheck(parse("2025-02-29 커피 500")), { canSave: false, problem: "달력에 있는 날짜를 적어 주세요." });
  assert.match(quickEntryCheck(parse("집 1000000000000")).problem, /12자리/);
});

test("자세히 입력에는 대신 보여 준 분류 이름을 내용으로 옮기지 않는다", () => {
  assert.deepEqual(quickToForm(null, "in"), { type: "in" });
  assert.equal(quickToForm(parse("8000"), "out", now).label, "");
  const taxi = quickToForm(parse("어제 택시 12000"), "out", now);
  assert.deepEqual([taxi.label, taxi.cat, taxi.amount, taxi.date], ["택시", "교통", -12000, "2026-12-22"]);
});

test("빠른 기록은 해석한 금액과 내용, 분류, 날짜를 보여 준다", () => {
  const view = quick("어제 택시 12000");
  assert.equal(view.get("status").text, "−₩12,000 내용 택시 분류 교통 날짜 어제");
  assert.equal(view.get("button", "저장하기").attrs.disabled, undefined);
  assert.match(view.description(view.field("한 줄 기록")), /3\/2 점심 8000/);
});

test("빈 입력은 결과를 숨기고 예시를, 기록이 쌓이면 자주 쓰는 기록을 보여 준다", () => {
  const empty = quick("");
  assert.equal(empty.get("status").text, "");
  assert.notEqual(empty.get("button", "저장하기").attrs.disabled, undefined);
  empty.get("group", "입력 예시");
  const used = quick("", { frequent: [{ label: "스타벅스", cat: "카페", amount: 12300 }] });
  used.get("group", "자주 쓰는 기록");
  used.get("button", "스타벅스 12,300");
});

test("날짜 오류와 저장 실패를 알리고 저장 중에는 막는다", () => {
  const wrong = quick("2025-02-29 커피 500");
  assert.equal(wrong.get("alert").text, "달력에 있는 날짜를 적어 주세요.");
  assert.notEqual(wrong.get("button", "저장하기").attrs.disabled, undefined);
  assert.equal(quick("점심 8000", { action: action({ error: "저장하지 못했어요." }) }).get("alert").text, "저장하지 못했어요.");
  const busy = quick("점심 8000", { action: action({ busy: true }) });
  assert.notEqual(busy.get("button", "저장 중…").attrs.disabled, undefined);
});

test("기록 폼은 추가·복제·수정에 맞는 제목과 바닥 버튼을 보여 준다", () => {
  const form = (draft: Parameters<typeof TxnModalForm>[0]["draft"], onBack?: () => void) => render(h(TxnModalForm, {
    action: action(), draft, onSave: async () => {}, onDelete: async () => {}, onBack,
  }));
  const add = form({ type: "out" }, noop);
  add.get("heading", "기록 추가");
  assert.match(add.text, /금액만 적어도 저장돼요/);
  assert.deepEqual(add.all("button").slice(-3).map((button) => button.name), ["한 줄로 적기", "취소", "추가하기"]);
  add.field("받는 분");
  assert.match(form({ type: "out", label: "점심" }).text, /복사한 내용을 고쳐서/);
  const edit = form({ id: 1, type: "in", amount: 3200000, label: "월급", cat: "월급", date: "2026-12-10", time: "09:00", note: "연말" });
  edit.get("heading", "기록 수정");
  assert.equal(edit.field("금액").attrs.value, "3,200,000");
  assert.equal(edit.field("날짜").attrs.type, "date");
  assert.equal(edit.field("메모").attrs.value, "연말");
  edit.field("입금자");
  assert.deepEqual(edit.all("button").slice(-3).map((button) => button.name), ["삭제", "취소", "저장하기"]);
});
