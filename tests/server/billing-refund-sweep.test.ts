// 환불 웹훅을 놓쳤을 때. 청구 작업이 남은 환불을 마무리하고, 갱신 청구 전에 직전 결제가 취소됐는지 확인한다.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { GRACE_MS } from "@/lib/billing/cycle";
import { reconcileOrder } from "@/lib/billing/reconcile";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { DAY, paidEnv, setup, subscribe, type Env } from "./billing-fake";

const ORDER = "pro_order_0001";
const NEXT = "pro_order_0002";

function quiet(t: TestContext) {
  const errors: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { errors.push(args.map(String).join(" ")); });
  t.mock.method(console, "warn", () => undefined);
  return errors;
}

/** 결제사에 주문을 조회한 횟수를 센다. */
function countLookups(env: Env) {
  const seen: string[] = [];
  const { paymentByOrderId } = env.gateway;
  env.gateway.paymentByOrderId = async (orderId, options) => {
    seen.push(orderId);
    assert.ok(options?.timeoutMs, "함수 시간 안에 끝내도록 제한 시간을 둔다");
    return paymentByOrderId(orderId, options);
  };
  return seen;
}

function assertEnded(env: Env) {
  assert.equal(env.row().status, "expired");
  assert.equal(env.row().billingKey, null);
  assert.equal(env.profile.tier, "free");
  assert.equal(env.payment().refundedAmount, 3900);
  assert.notEqual(env.payment().refundAppliedAt, null);
  assert.deepEqual([...env.remote.keys()], [ORDER], "환불한 사람을 다시 청구하지 않는다");
}

// ── 기록은 됐지만 구독에 반영하지 못한 환불 ─────────────────────

for (const step of ["get", "update", "markRefundApplied"] as const) {
  test(`환불을 기록한 뒤 ${step} 에서 끊겼으면 다음 청구 작업이 마저 끝낸다`, async (t) => {
    quiet(t);
    const env = await paidEnv();
    env.advance(5);
    env.cancelRemote(ORDER);
    env.failOnce.add(step);
    assert.equal((await reconcileOrder(env.deps, ORDER)).kind, "store_error");
    assert.equal(env.payment().refundAppliedAt, null);
    env.advance(1);
    assert.equal((await env.service.runDue()).refunded, 1);
    assertEnded(env);
    env.advance(1);
    assert.equal((await env.service.runDue()).refunded, 0, "끝낸 환불은 다시 읽지 않는다");
    env.advance(40);
    await env.service.runDue();
    assertEnded(env);
  });
}

test("일부만 환불한 결제는 건드리지 않고, 다음 결제일에 그대로 청구한다", async () => {
  const env = await paidEnv();
  env.advance(5);
  env.cancelRemote(ORDER, 1000);
  await reconcileOrder(env.deps, ORDER);
  const lookups = countLookups(env);
  assert.equal((await env.service.runDue()).refunded, 0);
  assert.deepEqual(lookups, []);
  env.advance(26);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "active");
});

test("결제사가 답하지 않으면 남은 환불은 다음 실행으로 미루고 멈춘다", async (t) => {
  const errors = quiet(t);
  const env = await paidEnv();
  env.cancelRemote(ORDER);
  env.failOnce.add("get");
  await reconcileOrder(env.deps, ORDER);
  env.payments.set("pro_order_0009", { ...env.payment(), orderId: "pro_order_0009", userId: null });
  env.next.lookup = "down";
  const lookups = countLookups(env);
  assert.equal((await env.service.runDue()).refunded, 0);
  assert.equal(lookups.length, 1);
  assert.ok(errors.some((line) => line.includes("환불")));
  assert.equal(env.row().status, "active");
  delete env.next.lookup;
  assert.equal((await env.service.runDue()).refunded, 1, "우리 기록에만 있는 주문은 불일치로 남고 나머지는 끝낸다");
  assertEnded(env);
});

// ── 갱신 청구 전 확인 ───────────────────────────────────────────

test("결제사에서만 전액 취소하고 웹훅을 놓쳤으면, 다음 결제일에 청구하지 않고 환불을 반영한다", async () => {
  const env = await paidEnv();
  env.advance(5);
  env.cancelRemote(ORDER);
  env.advance(26);
  assert.equal((await env.service.runDue()).expired, 1);
  assertEnded(env);
  assert.deepEqual(env.charges, [ORDER]);
  assert.equal(await env.openApp(), "free");
  assert.deepEqual(await subscribe(env), { ok: true, status: "active" }, "다시 가입할 수 있다");
});

test("두 실행이 겹쳐도 환불된 구독을 청구하지 않는다", async () => {
  const env = await paidEnv();
  env.cancelRemote(ORDER);
  env.advance(31);
  await Promise.all([env.service.runDue(), env.service.runDue()]);
  assertEnded(env);
  assert.deepEqual(env.charges, [ORDER]);
});

test("청구가 거절돼 다시 시도하는 날에도 먼저 확인한다", async () => {
  const env = await paidEnv();
  env.advance(30);
  env.cancelRemote(ORDER);
  const { canceledAt } = env.remote.get(ORDER)!.cancels![0];
  const canceled = env.remote.get(ORDER)!;
  env.remote.set(ORDER, { ...canceled, status: "DONE", balanceAmount: 3900, cancels: null }); // 첫날 조회에는 아직 보이지 않았다.
  env.advance(1);
  env.next.charge = "PAYMENT_FAILED";
  assert.equal((await env.service.runDue()).failed, 1);
  env.remote.set(ORDER, canceled);
  assert.ok(canceledAt < env.row().currentPeriodEnd!);
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  assertEnded(env);
});

test("일부만 취소됐으면 기록하고 청구한다. 첫 결제는 조회하지 않고, 결과를 확인할 때는 그 주문만 조회한다", async () => {
  const env = setup();
  const lookups = countLookups(env);
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  await env.service.runDue();
  assert.deepEqual(lookups, [], "체험 뒤 첫 결제에는 확인할 직전 결제가 없다");
  env.cancelRemote(ORDER, 1000);
  env.advance(31);
  env.next.charge = "lost";
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.deepEqual(lookups, [ORDER]);
  assert.equal(env.payment().refundedAmount, 1000);
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(lookups, [ORDER, NEXT]);
  assert.deepEqual(env.charges, [ORDER, NEXT]);
});

test("기간이 끝난 뒤에 환불한 결제는 웹훅으로 받았을 때처럼 지난 결제로 보고 청구를 이어 간다", async () => {
  const env = await paidEnv();
  env.advance(31.5);
  env.cancelRemote(ORDER);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.payment().refundedAmount, 3900);
  assert.notEqual(env.payment().refundAppliedAt, null);
});

test("확인하지 못하면 주문을 만들지 않고 미뤘다가, 확인되면 청구한다", async (t) => {
  quiet(t);
  const env = await paidEnv();
  env.advance(31);
  const before = env.row();
  env.next.lookup = "down";
  const counts = await env.service.runDue();
  assert.deepEqual([counts.retry, counts.halted], [1, false]);
  assert.deepEqual(env.row(), before);
  assert.equal(env.payments.size, 1);
  assert.equal(env.profile.tier, "pro");
  delete env.next.lookup;
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
});

test("확인하지 못한 채 유예가 지나면 플랜만 내리고, 청구해 보지 않은 구독은 만료하지 않는다", async (t) => {
  quiet(t);
  for (const stalled of [false, true]) {
    const env = await paidEnv();
    env.advance(31);
    env.next.lookup = "down";
    if (stalled) env.advance(10);
    else {
      for (let day = 0; day < GRACE_MS / DAY; day += 1) {
        await env.service.runDue();
        assert.equal(env.profile.tier, "pro");
        env.advance(1);
      }
    }
    assert.equal((await env.service.runDue()).retry, 1);
    assert.equal(await env.openApp(), "free");
    assert.equal(env.row().status, "active");
    assert.notEqual(env.row().billingKey, null);
    assert.deepEqual(env.charges, [ORDER]);
    delete env.next.lookup;
    env.advance(1);
    assert.equal((await env.service.runDue()).paid, 1);
    assert.equal(env.profile.tier, "pro");
  }
});

test("결제사 기록이 우리와 다르면 청구하지 않고 사람이 보게 남긴다", async (t) => {
  const errors = quiet(t);
  const env = await paidEnv();
  env.advance(31);
  env.remote.set(ORDER, { ...env.remote.get(ORDER)!, balanceAmount: 1 });
  assert.equal((await env.service.runDue()).retry, 1);
  assert.deepEqual(env.charges, [ORDER]);
  assert.ok(errors.some((line) => line.includes(ORDER) && line.includes("mismatch")), errors.join("\n"));
});

test("조회에서 키 오류가 나면 카드 청구와 같이 작업을 멈추고 아무도 끝내지 않는다", async (t) => {
  quiet(t);
  const env = await paidEnv();
  env.advance(40);
  env.gateway.paymentByOrderId = async () => ({ ok: false, kind: "rejected", status: 401, code: "PORTONE_UNAUTHORIZED", message: "" });
  assert.equal((await env.service.runDue()).halted, true);
  assert.equal(env.row().status, "active");
  assert.equal(env.profile.tier, "pro");
});

test("저장소는 전액 환불됐지만 반영이 남은 결제와 마지막으로 승인된 결제를 읽는다", async () => {
  const calls: URL[] = [];
  let rows: unknown[] = [
    { order_id: "a", amount: 3900, refunded_amount: 3900 },
    { order_id: "b", amount: 3900, refunded_amount: 1000 },
    { order_id: "c", amount: 39000, refunded_amount: 39000 },
  ];
  const store = createSupabaseBillingStore(createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => { calls.push(new URL(String(input))); return Response.json(rows); } },
  }));
  assert.deepEqual(await store.unappliedRefunds(10), ["a", "c"]);
  assert.deepEqual(await store.unappliedRefunds(1), ["a"]);
  const pick = (url: URL, keys: string[]) => keys.map((key) => url.searchParams.get(key));
  assert.deepEqual(pick(calls[0], ["refunded_amount", "refund_applied_at"]), ["gt.0", "is.null"]);

  rows = [];
  assert.equal(await store.lastPaid("user-1"), null);
  assert.deepEqual(pick(calls[2], ["user_id", "status", "order", "limit"]), ["eq.user-1", "eq.done", "created_at.desc", "1"]);
});
