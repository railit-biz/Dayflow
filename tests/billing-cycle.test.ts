import assert from "node:assert/strict";
import test from "node:test";
import {
  addPeriod,
  afterCancel,
  afterChargeFailure,
  afterChargeSuccess,
  isEntitled,
  MAX_CHARGE_FAILURES,
  newCustomerKey,
  newOrderId,
  planRegistration,
  type BillingSubscription,
} from "@/lib/billing/cycle";
import { TRIAL_DAYS } from "@/lib/payments/pricing";

const now = new Date("2026-12-23T03:00:00Z"); // 한국 시간 12월 23일 정오
const DAY = 86_400_000;
const base: BillingSubscription = {
  userId: "user-1",
  customerKey: "00000000-0000-4000-8000-000000000000",
  billing: null,
  status: "none",
  billingKey: null,
  cardLabel: null,
  trialUsed: false,
  currentPeriodEnd: null,
  nextChargeAt: null,
  failedCount: 0,
  pendingOrderId: null,
  planOffAt: null, cancelRequestedAt: null, updatedAt: "",
};
const iso = (offsetDays: number) => new Date(now.getTime() + offsetDays * DAY).toISOString();

test("한 주기 뒤는 한국 시간 기준 같은 날짜이고 없는 날짜는 그 달 마지막 날이다", () => {
  const kst = (date: Date) => new Date(date.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
  assert.equal(kst(addPeriod(new Date("2027-01-30T15:30:00Z"), "month")), "2027-02-28"); // 1/31 00:30 KST
  assert.equal(kst(addPeriod(new Date("2028-01-31T03:00:00Z"), "month")), "2028-02-29");
  assert.equal(kst(addPeriod(new Date("2026-12-23T03:00:00Z"), "month")), "2027-01-23");
  assert.equal(kst(addPeriod(new Date("2028-02-29T03:00:00Z"), "year")), "2029-02-28");
  // 시각은 그대로 둔다.
  assert.equal(addPeriod(now, "month").toISOString(), "2027-01-23T03:00:00.000Z");
});

test("결제사에 보낼 수 있는 모양의 주문번호와 고객 키를 만든다", () => {
  const orderId = newOrderId();
  assert.match(orderId, /^[A-Za-z0-9_=-]{10,64}$/);
  assert.notEqual(orderId, newOrderId());
  const key = newCustomerKey();
  assert.ok(key.length >= 22 && key.length <= 255);
  assert.match(key, /^[A-Za-z0-9\-_=.@]+$/);
});

test("처음 등록하면 체험을 시작하고 체험이 끝날 때 첫 청구를 한다", () => {
  const plan = planRegistration(base, "month", now);
  assert.equal(plan.chargeNow, false);
  assert.deepEqual(plan.patch, {
    billing: "month", failedCount: 0, status: "trialing", trialUsed: true, currentPeriodEnd: iso(TRIAL_DAYS), nextChargeAt: iso(TRIAL_DAYS),
  });
});

test("체험을 쓴 뒤 다시 가입하면 바로 청구하고, 해지 후 남은 기간이 있으면 그 끝에 청구한다", () => {
  assert.equal(planRegistration({ ...base, status: "expired", trialUsed: true }, "year", now).chargeNow, true);
  const resumed = planRegistration({ ...base, status: "canceled", trialUsed: true, currentPeriodEnd: iso(10) }, "month", now);
  assert.deepEqual(resumed, { chargeNow: false, patch: { billing: "month", failedCount: 0, status: "active", nextChargeAt: iso(10) } });
  // 기간이 끝난 해지는 재개가 아니다.
  const ended = planRegistration({ ...base, status: "canceled", trialUsed: true, currentPeriodEnd: iso(-1) }, "month", now);
  assert.equal(ended.chargeNow, true);
});

test("청구에 성공하면 원래 결제일을 이어 가고, 오래 끊겼으면 오늘부터 센다", () => {
  const trialEnd = { ...base, status: "trialing" as const, currentPeriodEnd: now.toISOString() };
  assert.equal(afterChargeSuccess(trialEnd, "month", now).currentPeriodEnd, "2027-01-23T03:00:00.000Z");
  // 이틀 밀린 재시도로 성공해도 결제일은 그대로다.
  const late = afterChargeSuccess({ ...trialEnd, currentPeriodEnd: iso(-2), failedCount: 2 }, "month", now);
  assert.equal(late.currentPeriodEnd, addPeriod(new Date(iso(-2)), "month").toISOString());
  assert.equal(late.failedCount, 0);
  assert.equal(late.pendingOrderId, null);
  // 만료 뒤 재가입은 오늘부터.
  const restart = afterChargeSuccess({ ...base, status: "expired", currentPeriodEnd: iso(-60) }, "year", now);
  assert.equal(restart.currentPeriodEnd, addPeriod(now, "year").toISOString());
  assert.equal(restart.status, "active");
  // 만료된 지 하루 만에 재가입해도 지난 결제일에 맞추지 않는다(하루를 잃지 않게).
  const soon = afterChargeSuccess({ ...base, status: "expired", currentPeriodEnd: iso(-1) }, "month", now);
  assert.equal(soon.currentPeriodEnd, addPeriod(now, "month").toISOString());
});

test("청구에 실패하면 하루 뒤 다시 시도하고 연달아 실패하면 만료한다", () => {
  let sub: BillingSubscription = { ...base, status: "active", billing: "month", billingKey: "key", currentPeriodEnd: now.toISOString() };
  for (let attempt = 1; attempt < MAX_CHARGE_FAILURES; attempt += 1) {
    const { expired, patch } = afterChargeFailure(sub, now);
    assert.equal(expired, false);
    assert.deepEqual(patch, {
      status: "past_due", failedCount: attempt, nextChargeAt: new Date(now.getTime() + 20 * 3_600_000).toISOString(), pendingOrderId: null,
    });
    sub = { ...sub, ...patch };
  }
  const last = afterChargeFailure(sub, now);
  assert.equal(last.expired, true);
  assert.equal(last.patch.status, "expired");
  assert.equal(last.patch.billingKey, null);
  assert.equal(last.patch.nextChargeAt, null);
  assert.equal(last.patch.planOffAt, now.toISOString(), "플랜을 내리지 못해도 다음 실행이 알 수 있게 끝난 시각을 남긴다");
});

test("해지하면 남은 기간까지 Pro 이고, 결제가 밀린 상태면 바로 끝난다", () => {
  const active = { ...base, status: "active" as const, billingKey: "key", currentPeriodEnd: iso(10) };
  const kept = afterCancel(active, now);
  assert.equal(kept.endsNow, false);
  assert.equal(kept.patch.status, "canceled");
  assert.equal(kept.patch.billingKey, null);
  assert.equal(isEntitled({ ...active, ...kept.patch }, now), true);
  assert.equal(isEntitled({ ...active, ...kept.patch }, new Date(iso(11))), false);

  const pastDue = afterCancel({ ...active, status: "past_due", currentPeriodEnd: iso(-1) }, now);
  assert.equal(pastDue.endsNow, true);
  assert.equal(pastDue.patch.status, "expired");
  assert.equal(pastDue.patch.planOffAt, now.toISOString());
  assert.equal(kept.patch.planOffAt, undefined);
  // 체험 중 해지도 체험이 끝날 때까지 Pro 다.
  assert.equal(afterCancel({ ...active, status: "trialing", currentPeriodEnd: iso(2) }, now).endsNow, false);
});
