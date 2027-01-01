// 청구 두 개가 겹치거나 늦게 돌 때. 결제 기록과 구독이 어긋나면 환불·다음 청구가 틀어진다.
import assert from "node:assert/strict";
import test from "node:test";
import { reconcileOrder } from "@/lib/billing/reconcile";
import { createBillingService } from "@/lib/billing/service";
import { account, setup, subscribe } from "./billing-fake";

const ORDER = "pro_order_0001";

/** 체험을 쓴 뒤 재가입했는데 첫 청구의 응답을 잃어 주문만 남은 상태. */
async function lostRejoin() {
  const env = setup();
  await env.service.prepare(account, "month");
  env.rows.set("user-1", { ...env.row(), status: "expired", trialUsed: true });
  env.next.charge = "lost";
  assert.deepEqual(await subscribe(env), { ok: false, reason: "pending" });
  return env;
}

test("같은 주문을 두 실행이 함께 확인해도 결제와 구독의 기간 끝이 같고, 환불하면 Pro 가 끝난다", async () => {
  const env = await lostRejoin();
  // 실행마다 시계가 조금씩 다르다.
  let tick = 0;
  const late = createBillingService({ ...env.deps, now: () => new Date(env.now().getTime() + (tick += 1000)) });
  await Promise.all([env.service.runDue(), late.runDue()]);
  assert.equal(env.row().status, "active");
  assert.equal(env.payment(ORDER).periodEnd, env.row().currentPeriodEnd);
  assert.equal(env.row().nextChargeAt, env.row().currentPeriodEnd);

  env.advance(1);
  env.cancelRemote(ORDER);
  const refund = await reconcileOrder(env.deps, ORDER);
  assert.equal(refund.kind === "applied" && refund.pro, "ended");
  env.advance(40);
  await env.service.runDue();
  assert.equal(env.remote.size, 1, "환불한 사람을 다시 청구하지 않는다");
});

test("승인된 결제 기록은 늦게 끝난 실행이 덮지 못한다", async () => {
  const env = await lostRejoin();
  await env.service.runDue();
  const before = env.payment(ORDER);
  await env.store.finishPayment(ORDER, { status: "done", paymentKey: "other", approvedAt: null, periodEnd: "2030-01-01T00:00:00.000Z", receiptUrl: null });
  await env.store.finishPayment(ORDER, { status: "failed", code: "X", message: "" });
  assert.deepEqual(env.payment(ORDER), before);
});

test("목록을 읽은 뒤 다른 실행이 정리한 주문은 결제사에 보내지 않는다", async () => {
  const env = await lostRejoin();
  const stale = await env.store.due(env.now(), 10);
  await env.service.runDue();
  const sent = env.charges.length;
  const service = createBillingService({ ...env.deps, store: { ...env.store, due: async () => stale } });
  assert.equal((await service.runDue()).busy, 1);
  assert.equal(env.charges.length, sent);
});

test("청구 기록에 실패하면 주문을 놓지 않아 옛 목록으로 두 번 청구되지 않는다", async () => {
  const env = await lostRejoin();
  await env.service.runDue();
  env.advance(31);
  env.failOnce.add("logPayment");
  await env.service.runDue();
  assert.equal(env.row().pendingOrderId, "pro_order_0002");
  // 기록을 이제야 남겼으니 결제가 없다는 답은 하루 뒤에 믿는다.
  assert.equal((await env.service.runDue()).unknown, 1);
  env.advance(1);
  assert.equal((await env.service.runDue()).retry, 1, "보내지 않은 주문인 것을 확인하고 놓는다");
  await Promise.all([env.service.runDue(), env.service.runDue()]);
  assert.deepEqual(env.charges, [ORDER, "pro_order_0003"]);
  assert.equal(env.row().pendingOrderId, null);
});

test("결과를 확인하는 사이 가격이 바뀌어도 처음 기록한 금액으로 승인을 확인한다", async () => {
  const env = setup();
  await env.service.prepare(account, "month");
  env.rows.set("user-1", { ...env.row(), status: "expired", trialUsed: true });
  env.next.charge = "lost";
  await subscribe(env);
  env.payments.set(ORDER, { ...env.payment(ORDER), amount: 2900 });
  env.remote.set(ORDER, { ...env.remote.get(ORDER)!, totalAmount: 2900, balanceAmount: 2900 });
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.payment(ORDER).status, "done");
});
