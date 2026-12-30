import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { catsFor, parseQuickTxn } from "@/lib/txn-parse";
import { QuickTxnFields, type QuickTxnFieldsProps } from "@/screens/mobile/sheets/txn/QuickTxnFields";
import { TxnFields, type TxnFieldsProps } from "@/screens/mobile/sheets/txn/TxnFields";

const noop = () => {};
const today = new Date(2026, 11, 23);

const quick = (props: Partial<QuickTxnFieldsProps> = {}) => render(h(QuickTxnFields, {
  type: "out", onTypeChange: noop, text: "", onTextChange: noop, parsed: null,
  cats: catsFor("out"), onCat: noop, onDate: noop,
  frequent: [], onPick: noop, saving: false, onSubmit: noop, ...props,
}));

const form = (props: Partial<TxnFieldsProps> = {}) => render(h(TxnFields, {
  id: "txn", type: "out", changeType: noop, amount: "11,500", setAmount: noop, amountError: "",
  date: "2026-12-23", setDate: noop, dateError: "", time: "12:40", setTime: noop,
  cats: catsFor("out"), cat: "식비", setCat: noop, label: "샐러디", setLabel: noop,
  counterparty: "", setCounterparty: noop, note: "", setNote: noop, submit: noop, ...props,
}));

test("빠른 기록은 적기 전에 안내를, 적은 뒤에 해석 결과를 같은 자리에 알린다", () => {
  const empty = quick();
  assert.equal(empty.get("status", "해석 결과").text, "적은 내용이 여기에 보여요");
  assert.match(empty.description(empty.field("한 줄 기록")), /어제 커피 4,500/);
  assert.equal(empty.all("group", "자주 쓰는 기록").length, 0);

  const filled = quick({ text: "어제 택시 12,000", parsed: parseQuickTxn("어제 택시 12,000", "out", today) });
  assert.match(filled.get("status", "해석 결과").text, /−₩12,000.*택시.*교통.*어제/);
  // 분류와 날짜는 그 자리에서 고치는 버튼이고, 누르기 전에는 접혀 있다.
  for (const name of ["분류 교통 고치기", "날짜 어제 고치기"]) {
    assert.equal(filled.get("button", name).attrs["aria-expanded"], "false");
  }
  assert.equal(filled.all("group", "분류 고르기").length, 0);
});

test("자주 쓰는 기록은 이름과 금액을 함께 읽고, 날짜가 틀리거나 저장 중이면 막는다", () => {
  const frequent = [{ label: "스타벅스", cat: "카페", amount: 12300 }];
  assert.equal(quick({ frequent }).get("button", "스타벅스 12,300").attrs.disabled, undefined);
  assert.notEqual(quick({ frequent, saving: true }).get("button", /스타벅스/).attrs.disabled, undefined);
  const parsed = parseQuickTxn("2/30 커피 500", "out", today);
  assert.ok(parsed?.dateError);
  assert.notEqual(quick({ frequent, parsed }).get("button", /스타벅스/).attrs.disabled, undefined);
});

test("거래 폼은 금액 기호를 값과 이름에 섞지 않고 날짜·시간 입력을 쓴다", () => {
  const out = form();
  assert.equal(out.get("textbox", "금액").attrs.value, "11,500");
  assert.match(out.text, /−₩/);
  assert.equal(out.field("날짜").attrs.type, "date");
  assert.equal(out.field("시간").attrs.type, "time");
  assert.equal(out.description(out.field("내용")), "비워 두면 분류 이름으로 저장해요");
  assert.equal(out.get("button", "식비").attrs["aria-pressed"], "true");
  assert.equal(out.all("textbox", "받는 분").length, 1);

  const income = form({ type: "in", cats: catsFor("in"), cat: "월급" });
  assert.match(income.text, /\+₩/);
  assert.equal(income.all("textbox", "입금자").length, 1);
});

test("거래 폼의 오류는 그 칸에 이어지고 예전 분류도 고른 채로 남는다", () => {
  const view = form({
    amountError: "금액을 적어 주세요.", dateError: "날짜를 골라 주세요.",
    cats: ["반려동물 용품", ...catsFor("out")], cat: "반려동물 용품",
  });
  assert.equal(view.description(view.field("금액")), "금액을 적어 주세요.");
  assert.equal(view.field("금액").attrs["aria-invalid"], "true");
  assert.equal(view.description(view.field("날짜")), "날짜를 골라 주세요.");
  assert.equal(view.get("button", "반려동물 용품").attrs["aria-pressed"], "true");
});
