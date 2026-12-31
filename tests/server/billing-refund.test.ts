import assert from "node:assert/strict";
import test from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { endProAfterPartialRefund, reconcileOrder, shouldRetry } from "@/lib/billing/reconcile";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { createTossClient } from "@/lib/billing/toss";
import { paidEnv, setup, subscribe, type Env } from "./billing-fake";

const ORDER = "pro_order_0001";
const reconcile = (env: Env, order = ORDER) => reconcileOrder(env.deps, order);

test("승인 응답을 놓친 사이 취소된 결제는 멱등 재요청이 옛 DONE 을 돌려줘도 Pro 를 켜지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  assert.equal((await env.service.runDue()).unknown, 1);
  env.cancelRemote("pro_order_0001");

  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  assert.equal(env.row().status, "expired");
  assert.equal(await env.openApp(), "free");
  env.advance(40);
  await env.service.runDue();
  assert.deepEqual(new Set(env.charges), new Set(["pro_order_0001"]), "환불된 사용자를 새 주문으로 청구하지 않는다");
});

test("이미 처리된 주문이라는 응답 뒤 조회 결과가 취소면 실패로 세거나 다시 청구하지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  env.cancelRemote("pro_order_0001");
  env.advance(1);
  env.next.charge = "DUPLICATED_ORDER_ID";
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual(new Set(env.charges), new Set(["pro_order_0001"]));
});

test("이미 처리된 주문의 조회 결과가 부분 취소면 승인된 결제로 반영한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  env.cancelRemote("pro_order_0001", 1000);
  env.advance(1);
  env.next.charge = "DUPLICATED_ORDER_ID";
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "active");
});

test("청구 기록을 남기지 못하면 청구하지 않고 다음 실행에서 같은 주문으로 한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.failOnce.add("logPayment");
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.deepEqual(env.charges, []);
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  assert.equal((await env.service.runDue()).paid, 1);
});

test("승인 기록을 남기지 못하면 주문을 붙잡아 두고 다음 실행에서 기록까지 마친다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.failOnce.add("finishPayment");
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.payment().status, "done");
  assert.equal(env.payment().periodEnd, env.row().currentPeriodEnd);
});

test("전액 환불하면 Pro 를 끄고 카드를 지우고, 상태 조회와 청구 작업이 되살리지 않는다", async () => {
  const env = await paidEnv();
  assert.equal(env.profile.tier, "pro");
  assert.equal(env.payment().receiptUrl, `https://receipt.invalid/${ORDER}`);
  const key = env.row().billingKey;
  env.advance(2);
  env.cancelRemote(ORDER);
  const at = env.now().toISOString();

  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "ended" });
  const { status, nextChargeAt, billingKey, cardLabel, pendingOrderId } = env.row();
  assert.deepEqual({ status, nextChargeAt, billingKey, cardLabel, pendingOrderId }, {
    status: "expired", nextChargeAt: null, billingKey: null, cardLabel: null, pendingOrderId: null,
  });
  assert.deepEqual(env.deleted, [key]);
  assert.equal(env.payment().refundedAmount, 3900);
  assert.equal(env.payment().refundedAt, at);
  assert.equal(await env.openApp(), "free");

  // 같은 취소가 다시 와도 그대로다.
  assert.deepEqual(await reconcile(env), { kind: "unchanged", refundedAmount: 3900, full: true });
  assert.equal(env.refunds.size, 1);
  assert.equal(env.deleted.length, 1);

  env.advance(60);
  await env.service.runDue();
  assert.equal(env.charges.length, 1);
  assert.equal(await env.openApp(), "free");
});

test("해지하고 기간이 남은 결제를 전액 환불해도 바로 Pro 를 끈다", async () => {
  const env = await paidEnv();
  await env.service.cancel("user-1");
  assert.equal(await env.openApp(), "pro");
  env.cancelRemote(ORDER);
  assert.equal((await reconcile(env)).kind, "applied");
  assert.equal(env.row().status, "expired");
  assert.equal(await env.openApp(), "free");
});

test("여러 번 나눠 환불하면 취소마다 한 번씩 남고, 합계가 총액이 될 때만 Pro 를 끈다", async () => {
  const env = await paidEnv();
  env.advance(1);
  env.cancelRemote(ORDER, 1000);
  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 1000, full: false, pro: "kept" });
  assert.deepEqual(await reconcile(env), { kind: "unchanged", refundedAmount: 1000, full: false });
  assert.equal(await env.openApp(), "pro");
  assert.equal(env.row().status, "active");
  env.advance(1);
  env.cancelRemote(ORDER, 500);
  env.cancelRemote(ORDER);
  const both = await Promise.all([reconcile(env), reconcile(env)]);
  assert.ok(both.every((result) => result.kind === "applied" || result.kind === "unchanged"));
  assert.equal(env.payment().refundedAmount, 3900);
  assert.equal(env.refunds.size, 3);
  assert.equal(await env.openApp(), "free");
});

test("지난 기간의 결제를 환불하면 기록만 하고 지금 구독은 그대로 둔다", async () => {
  const env = await paidEnv();
  env.advance(31);
  assert.equal((await env.service.runDue()).paid, 1);
  const before = env.row();
  env.cancelRemote(ORDER);
  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "kept" });
  assert.deepEqual(env.row(), before);
  assert.equal(await env.openApp(), "pro");
  assert.deepEqual(await reconcile(env), { kind: "unchanged", refundedAmount: 3900, full: true });
});

test("기간이 끝난 뒤에 환불한 결제는 다음 결제가 밀려 있어도 지난 결제로 본다", async () => {
  const env = await paidEnv();
  env.advance(31);
  env.next.charge = "REJECT_CARD_PAYMENT";
  assert.equal((await env.service.runDue()).failed, 1);
  env.cancelRemote(ORDER);
  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "kept" });
  assert.equal(env.row().status, "past_due");
});

test("환불한 뒤 다시 가입할 수 있고, 옛 환불이 다시 와도 새 구독을 건드리지 않는다", async () => {
  const env = await paidEnv();
  env.advance(1);
  env.cancelRemote(ORDER);
  await reconcile(env);
  env.advance(1);
  assert.deepEqual(await subscribe(env), { ok: true, status: "active" });
  assert.deepEqual(env.charges, [ORDER, "pro_order_0002"]);
  assert.equal(await env.openApp(), "pro");
  assert.equal((await reconcile(env)).kind, "unchanged");
  assert.equal(env.row().status, "active");
  assert.equal(await env.openApp(), "pro");
});

test("우리 기록과 다른 결제는 반영하지 않고 이유를 돌려준다", async () => {
  const cases: Array<[string, (env: Env) => void, string]> = [
    ["없는 결제", (env) => env.remote.delete(ORDER), "not_found"],
    ["다른 주문", (env) => { env.remote.get(ORDER)!.orderId = "pro_order_9999"; }, "order_id"],
    ["다른 결제 키", (env) => { env.remote.get(ORDER)!.paymentKey = "pay_other"; }, "payment_key"],
    ["다른 총액", (env) => { env.remote.get(ORDER)!.totalAmount = 39000; }, "amount"],
    ["잔액과 맞지 않는 취소 합계", (env) => { env.remote.get(ORDER)!.balanceAmount = 1; }, "cancels"],
    ["끝나지 않은 취소", (env) => { env.remote.get(ORDER)!.cancels![0].cancelStatus = "IN_PROGRESS"; }, "cancels"],
  ];
  for (const [name, change, reason] of cases) {
    const env = await paidEnv();
    env.cancelRemote(ORDER);
    change(env);
    const result = await reconcile(env);
    assert.deepEqual(result, { kind: "mismatch", reason }, name);
    assert.equal(shouldRetry(result), false);
    assert.equal(env.refunds.size, 0);
    assert.equal(env.row().status, "active");
  }
  const env = await paidEnv();
  assert.deepEqual(await reconcile(env, "pro_order_9999"), { kind: "unknown_order" });
  assert.deepEqual(await reconcile(env), { kind: "unchanged", refundedAmount: 0, full: false });
  env.next.lookup = "down";
  const down = await reconcile(env);
  assert.deepEqual(down, { kind: "toss_unavailable", reason: "network" });
  assert.equal(shouldRetry(down), true);
});

test("중간에 실패해도 다시 부르면 나머지를 마저 반영하고 합계를 두 번 더하지 않는다", async () => {
  for (const step of ["recordRefunds", "get", "update", "markRefundApplied"] as const) {
    const env = await paidEnv();
    env.advance(1);
    env.cancelRemote(ORDER);
    env.failOnce.add(step);
    const failed = await reconcile(env);
    assert.deepEqual(failed, { kind: "store_error" }, step);
    assert.equal(shouldRetry(failed), true);
    assert.equal((await reconcile(env)).kind, "applied", step);
    assert.equal(env.payment().refundedAmount, 3900);
    assert.equal(env.row().status, "expired");
    assert.equal(await env.openApp(), "free", step);
    assert.equal((await reconcile(env)).kind, "unchanged");
  }
});

test("플랜 반영만 실패하면 다음 실행이 플랜을 내리고, 그사이 등록한 카드는 지우지 않는다", async () => {
  const env = await paidEnv();
  env.advance(1);
  env.cancelRemote(ORDER);
  env.profile.down = true;
  assert.deepEqual(await reconcile(env), { kind: "apply_failed", step: "plan" });
  assert.equal(env.row().status, "expired");
  assert.equal(env.profile.tier, "pro");
  env.profile.down = false;
  await env.store.update("user-1", { billingKey: "billing-key-new" });
  assert.equal((await reconcile(env)).kind, "applied");
  assert.equal(env.profile.tier, "free");
  assert.equal(env.row().billingKey, "billing-key-new");
});

test("승인 결과를 반영하기 전의 결제는 나중으로 미루고, 청구 작업이 환불까지 마무리한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  env.cancelRemote(ORDER);
  const pending = await reconcile(env);
  assert.deepEqual(pending, { kind: "payment_pending" });
  assert.equal(shouldRetry(pending), true);

  // 취소됐는지 확인하지 못하면 켜지도 끄지도 않는다.
  env.next.lookup = "down";
  env.advance(1);
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().pendingOrderId, ORDER);
  assert.equal(env.row().status, "trialing");
  delete env.next.lookup;
  assert.equal((await env.service.runDue()).expired, 1);
  assert.equal(env.payment().refundedAmount, 3900);
  assert.equal(env.payment().status, "done");
  assert.deepEqual(await reconcile(env), { kind: "unchanged", refundedAmount: 3900, full: true });
  assert.equal(await env.openApp(), "free");
  assert.deepEqual(await subscribe(env), { ok: true, status: "active" });
});

test("승인 직후 부분 취소된 결제는 Pro 를 켜고 취소도 기록한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  env.cancelRemote(ORDER, 900);
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "active");
  assert.equal(env.payment().refundedAmount, 900);
});

test("청구 작업이 구독에 반영하기 직전에 환불이 끼어들면 환불이 이긴다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const finish = env.store.finishPayment;
  env.store.finishPayment = async (...args) => {
    await finish(...args);
    env.cancelRemote(ORDER);
    assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "ended" });
  };
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().status, "expired");
  assert.equal(await env.openApp(), "free");
});

test("구독 반영과 플랜 반영 사이에 환불이 끼어들어도 늦은 Pro 가 환불을 덮지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const update = env.store.update;
  env.store.update = async (userId, patch, guard) => {
    const changed = await update(userId, patch, guard);
    if (patch.status === "active") {
      env.advance(1 / 86_400_000);
      env.cancelRemote(ORDER);
      await reconcile(env);
      env.advance(1 / 86_400_000);
    }
    return changed;
  };
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.equal(env.profile.tier, "free");
});

test("상태 조회가 구독을 읽은 직후 환불돼도 Pro 를 다시 켜지 않는다", async () => {
  const env = await paidEnv();
  env.advance(1);
  env.profile.tier = "free"; // 플랜 반영이 빠져 있어 상태 조회가 채우려는 상황
  const get = env.store.get;
  env.store.get = async (userId) => {
    const sub = await get(userId);
    env.store.get = get;
    env.advance(1 / 86_400_000);
    env.cancelRemote(ORDER);
    await reconcile(env);
    return sub;
  };
  assert.equal(await env.openApp(), "free");
});

test("다음 기간의 청구가 진행 중이면 그 주문을 잃지 않게 기다렸다가 결과에 맞춰 반영한다", async () => {
  for (const outcome of ["paid", "declined"] as const) {
    const env = await paidEnv();
    env.advance(30);
    const inPeriod = env.now().toISOString();
    env.advance(1);
    env.next.charge = outcome === "paid" ? "lost" : "down";
    await env.service.runDue();
    // 기간 안에 환불했지만 청구 전 조회에는 아직 보이지 않았다.
    env.cancelRemote(ORDER).cancels![0].canceledAt = inPeriod;
    const waiting = await reconcile(env);
    assert.deepEqual(waiting, { kind: "charge_in_progress" });
    assert.equal(shouldRetry(waiting), true);
    assert.equal(env.row().pendingOrderId, "pro_order_0002");
    assert.equal(env.payment().refundedAmount, 3900, "환불 기록은 먼저 남긴다");

    if (outcome === "declined") env.next.charge = "REJECT_CARD_PAYMENT";
    await env.service.runDue();
    const pro = outcome === "paid" ? "kept" : "ended";
    assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro });
    assert.equal(env.row().status, outcome === "paid" ? "active" : "expired");
    assert.equal(await env.openApp(), outcome === "paid" ? "pro" : "free");
  }
});

test("청구 도중 탈퇴해 마무리할 쪽이 없는 결제도 환불을 기록한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  env.rows.delete("user-1");
  env.payments.set(ORDER, { ...env.payment(), userId: null });
  env.cancelRemote(ORDER);
  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "kept" });
  assert.equal(env.payment().status, "done");
});

test("부분 환불 뒤 Pro 를 끝내기로 하면 구독만 끝내고 다시 불러도 그대로다", async () => {
  const env = await paidEnv();
  assert.deepEqual(await endProAfterPartialRefund(env.deps, ORDER), { kind: "mismatch", reason: "status" });
  env.advance(2);
  env.cancelRemote(ORDER, 3500);
  await reconcile(env);
  assert.deepEqual(await endProAfterPartialRefund(env.deps, ORDER), { kind: "applied", refundedAmount: 3500, full: false, pro: "ended" });
  assert.equal(await env.openApp(), "free");
  assert.equal(env.deleted.length, 1);
  // 재가입한 뒤 나머지까지 환불해도 새 구독은 그대로다.
  await subscribe(env);
  env.cancelRemote(ORDER);
  assert.deepEqual(await reconcile(env), { kind: "applied", refundedAmount: 3900, full: true, pro: "kept" });
  assert.equal(await env.openApp(), "pro");
});

test("토스 조회와 취소는 결제 키를 경로에 넣고 취소에는 멱등키를 붙인다", async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const toss = createTossClient({
    secretKey: "test_sk_example",
    fetch: async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return Response.json({ code: "NOT_CANCELABLE_AMOUNT", message: "취소 할 수 없는 금액 입니다." }, { status: 403 });
    },
  });
  await toss.paymentByKey("pay/1=");
  assert.equal(calls[0].url, "https://api.tosspayments.com/v1/payments/pay%2F1%3D");
  assert.equal(calls[0].init.method, "GET");
  assert.deepEqual(await toss.cancelPayment({ paymentKey: "pay_1", reason: "고객 요청", amount: 1000, idempotencyKey: "refund_1" }), {
    ok: false, kind: "rejected", status: 403, code: "NOT_CANCELABLE_AMOUNT", message: "취소 할 수 없는 금액 입니다.",
  });
  assert.equal(calls[1].url, "https://api.tosspayments.com/v1/payments/pay_1/cancel");
  assert.equal(new Headers(calls[1].init.headers).get("idempotency-key"), "refund_1");
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), { cancelReason: "고객 요청", cancelAmount: 1000 });
  await toss.cancelPayment({ paymentKey: "pay_1", reason: "전액", idempotencyKey: "refund_2" });
  assert.deepEqual(JSON.parse(String(calls[2].init.body)), { cancelReason: "전액" });
});

test("https 가 아닌 영수증 주소는 저장하지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const charge = env.toss.chargeBillingKey;
  env.toss.chargeBillingKey = async (req) => {
    const result = await charge(req);
    return result.ok ? { ok: true, data: { ...result.data, receipt: { url: "javascript:alert(1)" } } } : result;
  };
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.payment().receiptUrl, null);
});

test("저장소는 취소를 DB 함수 한 번으로 기록하고 결제 행을 그대로 읽는다", async () => {
  const calls: Array<{ path: string; method: string; body: unknown; prefer: string | null }> = [];
  const row = {
    order_id: ORDER, user_id: null, billing: "year", amount: 39000, status: "done", payment_key: "pay_1", failure_code: null,
    failure_message: null, approved_at: "2026-12-26T03:00:00+00:00", period_end: "2027-12-26T03:00:00+00:00", refunded_amount: 1000,
    refunded_at: "2026-12-27T03:00:00+00:00", refund_applied_at: null, receipt_url: null, created_at: "2026-12-26T02:59:00+00:00", updated_at: "",
  };
  const admin = createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        calls.push({
          path: url.pathname + url.search, method: init?.method ?? "GET",
          body: init?.body ? JSON.parse(String(init.body)) : null, prefer: new Headers(init?.headers).get("prefer"),
        });
        if (url.pathname.endsWith("/rpc/billing_record_refunds")) {
          return Response.json([{ refunded_amount: 1000, refunded_at: "2026-12-27T03:00:00+00:00", added: 1 }]);
        }
        return Response.json([row]);
      },
    },
  });
  const store = createSupabaseBillingStore(admin);
  assert.deepEqual(await store.payment(ORDER), {
    orderId: ORDER, userId: null, billing: "year", amount: 39000, status: "done", paymentKey: "pay_1",
    approvedAt: row.approved_at, periodEnd: row.period_end, refundedAmount: 1000, refundedAt: row.refunded_at,
    refundAppliedAt: null, receiptUrl: null, createdAt: row.created_at,
  });
  assert.deepEqual(await store.recordRefunds(ORDER, [
    { transactionKey: "c1", amount: 1000, reason: "고객 요청", canceledAt: "2026-12-27T12:00:00+09:00" },
  ]), { refundedAmount: 1000, refundedAt: "2026-12-27T03:00:00+00:00", added: 1 });
  assert.deepEqual(calls[1].body, {
    p_order_id: ORDER,
    p_refunds: [{ transaction_key: "c1", amount: 1000, reason: "고객 요청", canceled_at: "2026-12-27T12:00:00+09:00" }],
  });
  await store.logPayment({ orderId: ORDER, userId: "user-1", billing: "month", amount: 3900 });
  assert.match(calls[2].prefer ?? "", /resolution=ignore-duplicates/);
  assert.match(calls[2].path, /on_conflict=order_id/);
});
