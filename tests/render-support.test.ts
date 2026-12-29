import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";

test("이름은 aria-label, 라벨, 글자 순서로 읽고 숨긴 요소는 뺀다", () => {
  const view = render(h("div", null,
    h("button", { "aria-label": "닫기" }, "×"),
    h("button", null, h("span", { "aria-hidden": true }, "＋"), "기록 & 추가"),
    h("div", { "aria-hidden": true }, h("button", null, "숨김")),
    h("section", { "aria-labelledby": "t" }, h("h2", { id: "t" }, "거래")),
    h("label", { htmlFor: "a" }, "금액"), h("input", { id: "a", "aria-describedby": "m", defaultValue: "a>b" }), h("p", { id: "m" }, "숫자만"),
    h("label", null, h("input", { type: "checkbox" }), "동의"),
  ));
  assert.deepEqual(view.all("button").map((item) => item.name), ["닫기", "기록 & 추가"]);
  assert.equal(view.get("region").name, "거래");
  assert.equal(view.description(view.field("금액")), "숫자만");
  assert.equal(view.get("checkbox", "동의").tag, "input");
  assert.throws(() => view.get("button", "없는 버튼"), /닫기/);
});
