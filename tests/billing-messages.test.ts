import assert from "node:assert/strict";
import test from "node:test";
import type { BillingSummary } from "@/lib/billing/cycle";
import { billingDate, cancelNotice, checkoutTerms, describeBilling, failureMessage, proOffer } from "@/lib/billing/messages";

const base: BillingSummary = {
  status: "active", billing: "month", cardLabel: "현대 4330****", currentPeriodEnd: "2027-01-30T15:30:00.000Z",
  nextChargeAt: "2027-01-30T15:30:00.000Z", amount: 3900, pending: false, trialAvailable: false,
};

test("shows billing dates in Korean time regardless of the device timezone", () => {
  assert.equal(billingDate("2027-01-30T15:30:00.000Z"), "2027년 1월 31일");
});

test("tells people who used the trial that they are charged right away", () => {
  const paid = checkoutTerms("month", false);
  assert.match(paid.button, /3,900.*결제하기/);
  assert.match(paid.terms, /바로 결제/);
  assert.doesNotMatch(paid.button + paid.terms, /무료|체험/);
  assert.match(checkoutTerms("year", true).terms, /지금은 결제되지 않아요.*39,000/);
});

test("describes each subscription state with the action that works in it", () => {
  assert.equal(describeBilling(base)?.action, "cancel");
  assert.match(describeBilling(base)!.lines[0], /2027년 1월 31일에 ₩3,900/);
  assert.match(describeBilling({ ...base, status: "trialing" })!.title, /체험/);
  assert.equal(describeBilling({ ...base, status: "past_due" })?.tone, "alert");
  assert.equal(describeBilling({ ...base, status: "canceled", nextChargeAt: null, amount: null })?.action, "resume");
  // 결과를 모르는 청구가 있으면 서버가 해지를 거절하므로 버튼을 두지 않는다.
  assert.equal(describeBilling({ ...base, pending: true })?.action, null);
  // 자동결제로 산 Pro 가 아니면 해지할 것이 없다.
  assert.equal(describeBilling({ ...base, status: "none" }), null);
});

test("warns that canceling an unpaid subscription ends Pro immediately", () => {
  assert.match(cancelNotice(base), /2027년 1월 31일까지/);
  assert.match(cancelNotice({ ...base, status: "past_due" }), /바로 무료 플랜/);
});

test("maps return codes to our own text", () => {
  assert.match(failureMessage("PAY_PROCESS_CANCELED"), /취소/);
  assert.match(failureMessage("REJECT_CARD_PAYMENT"), /한도/);
  assert.match(failureMessage("<b>anything</b>"), /등록하지 못했어요/);
});

test("promises the free trial only after the server confirms it", () => {
  assert.equal(proOffer("월 ₩3,900", { ...base, trialAvailable: true }), "3일 무료 체험 · 월 ₩3,900");
  assert.equal(proOffer("월 ₩3,900", { ...base, trialAvailable: false }), "월 ₩3,900");
  // 확인 전이거나 실패하면 구독 정보가 없다.
  assert.equal(proOffer("월 ₩3,900", null), "월 ₩3,900");
});
