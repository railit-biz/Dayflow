import assert from "node:assert/strict";
import test from "node:test";
import { quoteRefund, refundIdempotencyKey, type RefundInput } from "@/lib/billing/refund";

// 한국 시간 2026-12-26 10:00 결제, 2027-01-26 까지 31일.
const base: RefundInput = {
  amount: 3900, refunded: 0, used: true,
  approvedAt: new Date("2026-12-26T10:00:00+09:00"),
  periodEnd: new Date("2027-01-26T10:00:00+09:00"),
  now: new Date("2026-12-26T10:05:00+09:00"),
};
const quote = (patch: Partial<RefundInput>) => quoteRefund({ ...base, ...patch });

test("쓰지 않았으면 전액, 썼으면 결제한 날과 오늘을 포함해 이용한 날만큼 뺀다", () => {
  assert.equal(quote({ used: false }).refundNow, 3900);
  // 결제한 날 바로 요청: 하루치 125.8원 → 125원만 뺀다.
  assert.deepEqual(quote({}), {
    daysSincePaid: 0, withinWindow: true, usedDays: 1, periodDays: 31, deduction: 125, refundTotal: 3775, refundNow: 3775, remaining: 3900,
  });
  const third = quote({ now: new Date("2026-12-28T00:00:00+09:00") });
  assert.equal(third.usedDays, 3);
  assert.equal(third.refundNow, 3900 - Math.floor((3900 * 3) / 31));
});

test("기간은 결제한 날부터 7일째 되는 날의 한국 시간 끝까지다", () => {
  const last = quote({ now: new Date("2027-01-02T23:59:59+09:00") });
  assert.equal(last.daysSincePaid, 7);
  assert.equal(last.withinWindow, true);
  assert.equal(last.usedDays, 8);
  const over = quote({ now: new Date("2027-01-03T00:00:00+09:00") });
  assert.equal(over.daysSincePaid, 8);
  assert.equal(over.withinWindow, false);
  // 밤 11시 59분에 결제하고 1분 뒤면 이틀을 쓴 것으로 센다. 세계 표준시 날짜가 아니라 한국 날짜다.
  assert.equal(quote({ approvedAt: new Date("2026-12-26T23:59:30+09:00"), now: new Date("2026-12-27T00:00:10+09:00") }).usedDays, 2);
});

test("일할 계산의 총 일수는 그 결제의 실제 이용 기간이다", () => {
  const february = quote({
    approvedAt: new Date("2027-02-10T10:00:00+09:00"), periodEnd: new Date("2027-03-10T10:00:00+09:00"), now: new Date("2027-02-10T12:00:00+09:00"),
  });
  assert.equal(february.periodDays, 28);
  const year = quote({ amount: 39000, periodEnd: new Date("2027-12-26T10:00:00+09:00"), now: new Date("2026-12-31T10:00:00+09:00") });
  assert.equal(year.periodDays, 365);
  assert.equal(year.refundNow, 39000 - Math.floor((39000 * 6) / 365));
  // 기간을 다 썼으면 돌려줄 금액이 없다.
  assert.equal(quote({ now: new Date("2027-03-01T00:00:00+09:00") }).refundNow, 0);
});

test("이미 환불한 금액을 빼고, 남은 금액을 넘지 않는다", () => {
  assert.equal(quote({ refunded: 1000 }).refundNow, 2775);
  assert.equal(quote({ refunded: 3775 }).refundNow, 0);
  assert.equal(quote({ refunded: 3800 }).refundNow, 0);
  assert.equal(quote({ refunded: 3000, used: false }).refundNow, 900);
  for (const refunded of [0, 1, 2000, 3900]) for (const used of [true, false]) {
    const result = quote({ refunded, used });
    assert.ok(result.refundNow <= result.remaining);
  }
});

test("멱등키는 주문·남은 금액·취소 금액이 같을 때만 같다", () => {
  const key = refundIdempotencyKey("pro_order_0001", 3900, 1000);
  assert.equal(refundIdempotencyKey("pro_order_0001", 3900, 1000), key);
  assert.notEqual(refundIdempotencyKey("pro_order_0002", 3900, 1000), key);
  assert.notEqual(refundIdempotencyKey("pro_order_0001", 2900, 1000), key);
  assert.notEqual(refundIdempotencyKey("pro_order_0001", 3900, 1001), key);
});
