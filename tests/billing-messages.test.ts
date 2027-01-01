import assert from "node:assert/strict";
import test from "node:test";
import type { BillingSummary } from "@/lib/billing/cycle";
import { billingDate, cancelNotice, cardChangeFailure, checkoutTerms, deletionNotice, describeBilling, failureMessage, proOffer } from "@/lib/billing/messages";

const base: BillingSummary = {
  status: "active", billing: "month", cardLabel: "현대 4330****", currentPeriodEnd: "2027-01-30T15:30:00.000Z",
  nextChargeAt: "2027-01-30T15:30:00.000Z", amount: 3900, pending: false, cancelRequested: false, trialAvailable: false,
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
  // 결과를 모르는 청구가 있으면 카드는 바꿀 수 없고 해지만 예약할 수 있다. 재가입 결제를 확인하는 중에도 같다.
  for (const status of ["trialing", "active", "past_due", "canceled", "expired"] as const) {
    assert.equal(describeBilling({ ...base, status, pending: true })?.action, "reserve");
    assert.equal(describeBilling({ ...base, status, pending: true, cancelRequested: true })?.action, null);
  }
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
  assert.match(failureMessage("REGISTRATION_CLOSED"), /구독은 그대로예요/);
  assert.match(failureMessage("<b>anything</b>"), /등록하지 못했어요/);
});

test("tells an unpaid subscriber when the new card is charged, and explains why a pending payment locks the card", () => {
  const unpaid = describeBilling({ ...base, status: "past_due", nextChargeAt: "2027-01-31T21:00:00.000Z" })!;
  assert.ok(unpaid.lines.some((line) => /바로 결제되지 않고, 2027년 2월 1일에 새 카드로/.test(line)));
  const pending = describeBilling({ ...base, pending: true })!;
  assert.ok(pending.lines.some((line) => /확인이 끝날 때까지 카드는 바꿀 수 없어요/.test(line)));
  // 구독이 끝난 뒤 다시 가입한 결제를 확인하는 중이면 바꿀 카드가 없다.
  assert.ok(!describeBilling({ ...base, status: "expired", pending: true })!.lines.some((line) => /바꿀 수 없어요/.test(line)));
});

test("stays quiet when the card change is canceled and says the old card is kept when it fails", () => {
  assert.equal(cardChangeFailure("USER_CANCEL"), null);
  assert.equal(cardChangeFailure("PAY_PROCESS_CANCELED"), null);
  for (const code of ["INVALID_STOPPED_CARD", "TOSS_UNAVAILABLE", "CUSTOMER_MISMATCH", "<b>x</b>"]) {
    assert.match(cardChangeFailure(code)!, /기존 카드는 그대로예요/);
  }
  assert.match(cardChangeFailure("PAYMENT_IN_PROGRESS")!, /결제를 처리하고 있어서/);
  assert.match(cardChangeFailure("NOT_SUBSCRIBED")!, /해지/);
  // 바뀌었는지 모를 때는 그대로라고 단정하지 않는다.
  assert.doesNotMatch(cardChangeFailure("STORE_ERROR")!, /그대로/);
});

test("promises the free trial only after the server confirms it", () => {
  assert.equal(proOffer("월 ₩3,900", { ...base, trialAvailable: true }), "7일 무료 체험 · 월 ₩3,900");
  assert.equal(proOffer("월 ₩3,900", { ...base, trialAvailable: false }), "월 ₩3,900");
  // 확인 전이거나 실패하면 구독 정보가 없다.
  assert.equal(proOffer("월 ₩3,900", null), "월 ₩3,900");
});

test("explains what a cancellation does while the payment result is unknown, before and after reserving it", () => {
  const outcome = /결제되지 않았으면 바로 해지하고, 결제됐으면 그 기간이 끝날 때 해지해요/;
  for (const status of ["active", "past_due", "expired"] as const) {
    const pending = { ...base, status, pending: true };
    assert.match(cancelNotice(pending), outcome);
    // 이미 결제됐을 수 있으므로 더 결제되지 않는다고 단정하지 않는다.
    assert.doesNotMatch(cancelNotice(pending), /결제되지 않아요/);
    const reserved = describeBilling({ ...pending, cancelRequested: true })!;
    assert.equal(reserved.title, "해지를 예약했어요");
    assert.ok(reserved.lines.some((line) => outcome.test(line)));
  }
});

test("탈퇴 안내는 자동결제 구독 중이거나 결제를 확인하는 중에만 보여 준다", () => {
  for (const status of ["trialing", "active", "past_due"] as const) {
    assert.match(deletionNotice({ ...base, status })!, /남은 기간도.*더 결제되지 않아요.*카드.*먼저 구독을 해지/);
  }
  assert.match(deletionNotice({ ...base, status: "expired", pending: true })!, /확인 중인 결제.*먼저 해지를 예약/);
  assert.match(deletionNotice({ ...base, pending: true, cancelRequested: true })!, /예약한 해지가 끝난 뒤/);
  for (const status of ["none", "canceled", "expired"] as const) assert.equal(deletionNotice({ ...base, status }), null);
  // 조회에 실패했거나 아직 모르면 안내 없이 탈퇴할 수 있다.
  assert.equal(deletionNotice(null), null);
});

test("카카오페이를 쓰면 결제 전에 알리고 카드라고 하지 않는다", () => {
  for (const trial of [true, false]) {
    const { terms } = checkoutTerms("month", trial, true);
    assert.match(terms, /^카카오페이로 결제해요/);
    assert.doesNotMatch(terms, /카드/);
    assert.match(checkoutTerms("month", trial).terms, /^카드를 등록/);
  }
  for (const code of ["USER_CANCEL", "CUSTOMER_MISMATCH", "REGISTRATION_CLOSED", "CARD_WINDOW_FAILED"]) {
    assert.match(failureMessage(code, true), /카카오페이/);
    assert.doesNotMatch(`${failureMessage(code, true)}${cardChangeFailure(code, true) ?? ""}`, /카드/);
  }
  const kakaopay = { ...base, cardLabel: "카카오페이" };
  for (const summary of [{ ...kakaopay, status: "past_due" as const }, { ...kakaopay, pending: true }]) {
    assert.doesNotMatch(describeBilling(summary)!.lines.join(), /카드/);
  }
});
