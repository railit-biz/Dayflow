import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { StickyFields, type StickyFieldsProps } from "@/screens/mobile/sheets/sticky/StickyFields";
import { subDraft } from "@/screens/mobile/sheets/sub/subForm";
import { SubFields, type SubBillingValues, type SubFieldsProps } from "@/screens/mobile/sheets/sub/SubFields";
import type { Subscription } from "@/types";

const noop = () => {};
const monthly: SubBillingValues = {
  cycle: "월", setCycle: noop, month: 12, setMonth: noop, day: 23, setDay: noop, limit: 31,
};
const sub = (props: Partial<SubFieldsProps> = {}) => render(h(SubFields, {
  id: "sub", isEdit: false, name: "", setName: noop, nameError: "", price: "", setPrice: noop, priceError: "",
  billing: monthly, cat: "음악", setCat: noop, status: "active", setStatus: noop, applyPreset: noop, onSubmit: noop,
  ...props,
}));

test("매월 구독은 결제일만 고른다", () => {
  const view = sub();
  assert.equal(view.all("group", "자주 쓰는 서비스").length, 1);
  assert.equal(view.all("textbox", "한 달 결제 금액").length, 1);
  assert.equal(view.all("combobox", "결제 월").length, 0);
  assert.equal(view.all("combobox", "결제일").length, 1);
  assert.equal(view.all("option", /^매월 \d+일$/).length, 31);
});

test("매년 구독은 결제 월과 그 달에 있는 날만 고르고, 윤년 안내를 결제일에 잇는다", () => {
  const view = sub({ billing: { ...monthly, cycle: "년", month: 2, day: 29, limit: 29, hint: "평년에는 2월 28일이에요." } });
  assert.equal(view.all("textbox", "1년 결제 금액").length, 1);
  assert.equal(view.all("combobox", "결제 월").length, 1);
  assert.equal(view.all("option", /^\d+월$/).length, 12);
  assert.equal(view.all("option", "29일").length, 1);
  assert.equal(view.all("option", "30일").length, 0);
  assert.equal(view.description(view.get("combobox", "결제일")), "평년에는 2월 28일이에요.");
});

test("구독 수정은 상태를 보이고 오류를 칸에 잇는다", () => {
  const view = sub({ isEdit: true, status: "paused", nameError: "서비스 이름을 적어 주세요", priceError: "금액을 적어 주세요." });
  assert.equal(view.all("group", "자주 쓰는 서비스").length, 0);
  assert.equal(view.get("button", "일시정지").attrs["aria-pressed"], "true");
  assert.match(view.text, /합계에서 빠지고/);
  assert.equal(view.description(view.field("서비스 이름")), "서비스 이름을 적어 주세요");
  assert.equal(view.description(view.field("한 달 결제 금액")), "금액을 적어 주세요.");
  assert.equal(view.get("button", "음악").attrs["aria-pressed"], "true");
});

test("구독의 이름이나 분류를 바꾸면 머리글자와 색을 다시 정하게 비운다", () => {
  const saved: Subscription = {
    id: "s1", name: "멜론", cat: "음악", price: 9900, cycle: "월", day: 3, status: "active", initial: "M", color: "#4a8d5a", started: "2023.05",
  };
  const { name, cat, price, cycle, day, next, status } = saved;
  const values = { name, cat, price, cycle, day, next, status };
  const same = subDraft({ ...values, name: " 멜론 ", price: 10900 }, saved);
  assert.deepEqual([same.id, same.name, same.price, same.initial, same.color, same.started], ["s1", "멜론", 10900, "M", "#4a8d5a", "2023.05"]);
  assert.equal(subDraft({ ...values, name: "벅스" }, saved).initial, undefined);
  assert.equal(subDraft({ ...values, cat: "기타" }, saved).color, undefined);
  assert.equal("id" in subDraft(values), false);
});

test("스티커는 고른 색을 알리고, 빈 스티커 오류를 두 칸에 잇는다", () => {
  const sticky = (props: Partial<StickyFieldsProps> = {}) => render(h(StickyFields, {
    id: "note", color: "pink", setColor: noop, title: "", setTitle: noop, text: "", setText: noop, error: "", onSubmit: noop, ...props,
  }));
  const view = sticky();
  assert.deepEqual(view.all("button").map((b) => [b.name, b.attrs["aria-pressed"]]), [["노랑", "false"], ["분홍", "true"], ["파랑", "false"]]);
  assert.equal(view.all("alert").length, 0);
  const invalid = sticky({ error: "제목이나 내용 중 하나는 적어 주세요" });
  assert.equal(invalid.get("alert").text, "제목이나 내용 중 하나는 적어 주세요");
  for (const label of ["제목", "내용"]) assert.equal(invalid.description(invalid.field(label)), "제목이나 내용 중 하나는 적어 주세요");
});
