// 구독 상태 상자의 버튼. PC 설정과 모바일 프로필이 같은 컴포넌트를 쓴다.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { BillingSummary } from "@/lib/billing/cycle";

createRequire(import.meta.url).extensions[".css"] = (module) => { module.exports = {}; };

const base: BillingSummary = {
  status: "active", billing: "month", cardLabel: null, currentPeriodEnd: "2027-01-30T15:30:00.000Z",
  nextChargeAt: "2027-01-30T15:30:00.000Z", amount: 3900, pending: false, cancelRequested: false, trialAvailable: false,
};

async function buttons(patch: Partial<BillingSummary>) {
  const { BillingStatus } = await import("@/components/billing/BillingStatus");
  const html = renderToStaticMarkup(createElement(BillingStatus, {
    summary: { ...base, ...patch }, billingError: false, retryBilling() {}, busy: false, notice: null,
    resume() {}, async changeCard() {}, cancel: async () => null,
  }));
  return { html, labels: [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((match) => match[1].replace(/<[^>]+>/g, "")) };
}

test("확인 중에는 해지만, 예약한 뒤에는 상태만 보여 준다", async () => {
  assert.deepEqual((await buttons({})).labels, ["결제 수단 변경", "구독 해지"]);
  assert.deepEqual((await buttons({ cardLabel: "카카오페이" })).labels, ["결제 수단 변경", "구독 해지"]);
  for (const status of ["active", "expired"] as const) {
    assert.deepEqual((await buttons({ status, pending: true })).labels, ["구독 해지"]);
    const reserved = await buttons({ status, pending: true, cancelRequested: true });
    assert.deepEqual(reserved.labels, []);
    assert.match(reserved.html, /해지를 예약했어요/);
  }
});

test("상태마다 할 수 있는 일만 버튼으로 보인다", async () => {
  const cases: Array<[Partial<BillingSummary>, string[], RegExp]> = [
    [{ status: "trialing" }, ["결제 수단 변경", "구독 해지"], /무료 체험 중/],
    [{ status: "past_due" }, ["결제 수단 변경", "구독 해지"], /결제하지 못했어요/],
    [{ status: "canceled" }, ["다시 구독하기"], /해지했어요/],
    [{ status: "none" }, [], /^$/],
    [{ status: "expired" }, [], /^$/],
  ];
  for (const [patch, labels, text] of cases) {
    const view = await buttons(patch);
    assert.deepEqual(view.labels, labels, patch.status);
    assert.match(view.html, text);
  }
});
