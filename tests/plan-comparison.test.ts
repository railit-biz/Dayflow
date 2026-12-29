import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { PlanComparison } from "@/components/billing/PlanComparison";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import { FREE_RULES } from "@/lib/ledger-rules";
import { priceLabel } from "@/lib/payments/pricing";
import { FREE_GOALS } from "@/lib/savings";

const cells = (layout: "wide" | "compact") => {
  const view = render(h(PlanComparison, { layout }));
  const values = view.all("cell");
  return new Map(view.all("rowheader").map((row, i) => [row.name, [values[i * 2].name, values[i * 2 + 1].name]]));
};

test("비교표의 한도는 실제로 막는 값과 같다", () => {
  const wide = cells("wide");
  assert.deepEqual(wide.get("스티커"), [`최대 ${STICKY_LIMIT.free}장`, `최대 ${STICKY_LIMIT.pro}장`]);
  assert.deepEqual([wide.get("반복 거래")?.[0], wide.get("분류별 예산")?.[0], wide.get("자동 분류")?.[0], wide.get("저축 목표")?.[0]],
    [FREE_RULES, FREE_RULES, FREE_CATEGORIES, FREE_GOALS].map((limit) => `${limit}개`));
});

test("무료에 없는 기능은 기호 대신 말로 읽힌다", () => {
  assert.deepEqual(cells("wide").get("연간 분석"), ["없음", "월별 수입·지출, 연간 수지 비교"]);
  assert.deepEqual(cells("compact").get("연간 분석"), ["없음", "사용 가능"]);
});

test("이용 중 표시는 무료 계정으로 확인됐을 때만 붙는다", () => {
  const heads = (onFree?: boolean) => render(h(PlanComparison, { onFree })).all("columnheader").map((head) => head.name);
  assert.deepEqual(heads(), ["기능", "무료", "Pro"]);
  assert.deepEqual(heads(true), ["기능", "무료 · 이용 중", "Pro"]);
});

test("결제 주기는 두 모양 모두 같은 이름의 라디오 두 개다", () => {
  for (const layout of ["cards", "rows"] as const) {
    const view = render(h(PlanPicker, { value: "year", onChange() {}, layout, disabled: true }));
    assert.equal(view.get("radiogroup").name, "결제 주기");
    const [month, year] = view.all("radio");
    assert.ok(month.name.startsWith("월간") && month.name.includes(priceLabel("month")));
    assert.ok(year.name.startsWith("연간 추천") && year.name.includes(priceLabel("year")));
    assert.deepEqual([month, year].map((radio) => ["checked" in radio.attrs, "disabled" in radio.attrs]), [[false, true], [true, true]]);
  }
});
