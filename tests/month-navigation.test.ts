import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { MonthNavigation } from "@/screens/calendar/MonthNavigation";

const noop = () => {};

test("월 이동은 앞뒤 달 버튼과 달 이름을 두고, 돌아갈 곳이 있을 때만 오늘 버튼을 둔다", () => {
  const view = (onToday?: () => void) =>
    render(h(MonthNavigation, { label: "2026년 12월", onPrevious: noop, onNext: noop, onToday }));
  assert.deepEqual(view().all("button").map((button) => button.name), ["이전 달", "다음 달"]);
  assert.match(view().get("group", "월 이동").text, /2026년 12월/);
  view(noop).get("button", "오늘");
});
