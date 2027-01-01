// 결제 결과를 확인하는 동안 받은 해지. 결과가 정해지면 해지까지 한 번에 끝나고, 그사이 새로 청구되지 않는지 본다.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { reconcileOrder } from "@/lib/billing/reconcile";
import { createBillingService } from "@/lib/billing/service";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { account, newAuthKey, paidEnv, setup, subscribe, type Env } from "./billing-fake";

const USER = "user-1";
const ORDER = "pro_order_0001";
const MINUTE = 1 / 1440;

/** 체험이 끝난 날의 첫 청구 결과를 모르는 상태. lost: 승인됐지만 응답을 잃음. down: 결제사에 닿지 않음. */
async function pendingEnv(charge: "lost" | "down") {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = charge;
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().pendingOrderId, ORDER);
  return env;
}

/** 체험을 쓴 뒤 재가입했는데 즉시 청구의 결과를 모르는 상태. */
async function rejoinEnv(charge: "lost" | "down") {
  const env = setup();
  await env.service.prepare(account, "month");
  env.rows.set(USER, { ...env.row(), status: "expired", trialUsed: true });
  env.next.charge = charge;
  assert.deepEqual(await subscribe(env), { ok: false, reason: "pending" });
  assert.equal(env.row().status, "expired");
  return env;
}

async function reserve(env: Env) {
  const result = await env.service.cancel(USER);
  assert.ok(result.ok);
  assert.equal(result.summary.cancelRequested, true);
  assert.equal(result.summary.pending, true);
  return result.summary;
}

/** 넉 달 동안 매일 청구 작업을 돌린다. */
async function runMonths(env: Env) {
  for (let day = 0; day < 120; day += 1) {
    env.advance(1);
    await env.service.runDue();
  }
}

function captureErrors(t: TestContext) {
  const errors: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { errors.push(args.map(String).join(" ")); });
  return errors;
}

test("예약한 뒤 승인된 것으로 확인되면 그 기간 끝까지 Pro 이고, 만료된 뒤에도 다시 청구하지 않는다", async () => {
  const env = await pendingEnv("lost");
  await reserve(env);
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  const row = env.row();
  assert.equal(row.status, "canceled");
  assert.equal(row.currentPeriodEnd, "2027-01-30T03:00:00.000Z");
  assert.equal(row.currentPeriodEnd, env.payment().periodEnd);
  assert.deepEqual([row.nextChargeAt, row.billingKey, row.cardLabel, row.pendingOrderId, row.cancelRequestedAt], [null, null, null, null, null]);
  assert.equal(env.deleted.length, 1);
  assert.equal(await env.openApp(), "pro");
  env.advance(29);
  await env.service.runDue();
  assert.equal(await env.openApp(), "pro");

  await runMonths(env);
  assert.equal(env.row().status, "expired");
  assert.equal(await env.openApp(), "free");
  assert.deepEqual(env.charges, [ORDER]);
});

test("예약한 뒤 결제되지 않은 것으로 확인되면 바로 끝내고 카드를 지우며 다시 청구하지 않는다", async () => {
  const env = await pendingEnv("down");
  await reserve(env);
  assert.equal(await env.openApp(), "pro", "확인되기 전에는 그대로 둔다");
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  const row = env.row();
  assert.equal(row.status, "expired");
  assert.deepEqual([row.nextChargeAt, row.billingKey, row.pendingOrderId, row.cancelRequestedAt, row.planOffAt], [null, null, null, null, null]);
  assert.equal(env.payment().status, "failed");
  assert.equal(env.profile.tier, "free");
  assert.equal(env.deleted.length, 1);
  await runMonths(env);
  assert.deepEqual(env.charges, [ORDER], "예약한 뒤에는 청구 요청을 다시 보내지 않는다");
  assert.equal(env.remote.size, 0);
});

test("결제되지 않았고 이전 기간이 남았으면 그 끝까지 Pro 를 유지한다", async () => {
  const env = await pendingEnv("down");
  const end = new Date(env.now().getTime() + 5 * 86_400_000).toISOString();
  env.rows.set(USER, { ...env.row(), currentPeriodEnd: end });
  await reserve(env);
  env.advance(1);
  await env.service.runDue();
  assert.equal(env.row().status, "canceled");
  assert.equal(env.row().currentPeriodEnd, end);
  assert.equal(await env.openApp(), "pro");
  env.advance(5);
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.equal(env.profile.tier, "free");
});

test("플랜을 내리다 실패해도 해지는 끝났고 다음 실행이 플랜을 마저 내린다", async () => {
  const env = await pendingEnv("down");
  await reserve(env);
  env.advance(1);
  env.profile.down = true;
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.notEqual(env.row().planOffAt, null);
  env.profile.down = false;
  await env.service.runDue();
  assert.equal(env.profile.tier, "free");
  assert.equal(env.row().planOffAt, null);
});

for (const status of ["ABORTED", "EXPIRED"]) {
  test(`조회 결과가 ${status} 이면 기다리지 않고 결제되지 않은 것으로 끝낸다`, async () => {
    const env = await pendingEnv("lost");
    await reserve(env);
    env.remote.set(ORDER, { ...env.remote.get(ORDER)!, status });
    assert.equal((await env.service.runDue()).expired, 1);
    assert.equal(env.row().status, "expired");
    assert.equal(env.payment().status, "failed");
  });
}

test("결제가 없다는 답이 너무 일찍 오면 확정하지 않는다. 주문·예약 시각 모두 30분이 지나야 한다", async () => {
  const env = await pendingEnv("down");
  await reserve(env);
  env.advance(29 * MINUTE);
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().status, "trialing");
  assert.notEqual(env.row().cancelRequestedAt, null);
  env.advance(1 * MINUTE);
  assert.equal((await env.service.runDue()).expired, 1);

  // 어제 만든 주문이라도 예약한 시각부터 다시 센다.
  const old = await pendingEnv("down");
  old.advance(1);
  await reserve(old);
  old.advance(1 * MINUTE);
  assert.equal((await old.service.runDue()).unknown, 1);
  assert.equal(old.row().pendingOrderId, ORDER);
  assert.deepEqual(old.charges, [ORDER]);
});

test("주문 기록이 없으면 지금부터 세고, 결제되지 않은 것으로 단정하지 않는다", async () => {
  const env = await pendingEnv("down");
  env.payments.delete(ORDER);
  await reserve(env);
  env.advance(1);
  assert.equal((await env.service.runDue()).unknown, 1);
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  assert.deepEqual(env.charges, [ORDER]);
});

const refused = (status: number, code: string) => ({ ok: false, kind: "rejected", status, code, message: "" }) as const;
for (const [name, answer] of [
  ["네트워크 오류·5xx", { ok: false, kind: "unknown", reason: "network" }],
  ["키 오류(401)", refused(401, "PORTONE_UNAUTHORIZED")],
  ["권한 오류(403)", refused(403, "FORBIDDEN_REQUEST")],
  ["다른 이유의 404", refused(404, "NOT_FOUND_MERCHANT")],
] as const) {
  test(`조회 결과가 ${name}이면 며칠이 지나도 확정하지 않고 며칠째인지 남기며, 조회가 되면 끝낸다`, async (t) => {
    const env = await pendingEnv("lost");
    await reserve(env);
    const errors = captureErrors(t);
    const { paymentByOrderId } = env.gateway;
    env.gateway.paymentByOrderId = async () => answer;
    for (let day = 1; day <= 3; day += 1) {
      env.advance(1);
      const counts = await env.service.runDue();
      assert.equal(counts.unknown, 1);
      assert.equal(counts.halted, false, "예약 한 건의 조회가 다른 사람의 청구를 막지 않는다");
      assert.ok(errors.some((line) => line.includes(`${day}일째`) && line.includes(ORDER)), errors.join("\n"));
    }
    assert.equal(env.row().pendingOrderId, ORDER);
    assert.notEqual(env.row().cancelRequestedAt, null);
    assert.equal(env.payment().status, "pending");
    env.gateway.paymentByOrderId = paymentByOrderId;
    assert.equal((await env.service.runDue()).paid, 1);
    assert.equal(env.row().status, "canceled");
    assert.deepEqual(env.charges, [ORDER]);
  });
}

test("두 번 예약해도 처음 예약 시각을 지킨다", async () => {
  const env = await pendingEnv("down");
  await reserve(env);
  const first = env.row().cancelRequestedAt;
  env.advance(1);
  await reserve(env);
  assert.equal(env.row().cancelRequestedAt, first);
});

test("저장하기 전에 중간에 끊겨도 예약이 남아 다음 실행이 해지까지 마친다", async (t) => {
  captureErrors(t);
  for (const method of ["payment", "finishPayment", "update"] as const) {
    const env = await pendingEnv("lost");
    await reserve(env);
    env.advance(1);
    env.failOnce.add(method);
    await env.service.runDue();
    assert.notEqual(env.row().cancelRequestedAt, null, method);
    assert.equal(env.row().pendingOrderId, ORDER, method);
    await env.service.runDue();
    assert.equal(env.row().status, "canceled", method);
    assert.deepEqual(env.charges, [ORDER], method);
  }
});

// ── 겹치는 경우 ─────────────────────────────────────────────────

test("청구 요청을 보내기 직전에 예약하면 보내지 않는다", async () => {
  const env = await pendingEnv("down");
  env.advance(1);
  const { email } = env.store;
  env.store.email = async (userId) => {
    env.store.email = email;
    await reserve(env);
    return email(userId);
  };
  await env.service.runDue();
  assert.deepEqual(env.charges, [ORDER]);
  env.advance(1);
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.equal(env.remote.size, 0);
});

test("새 주문을 선점한 직후 예약해도 보내지 않고 다음 실행이 끝낸다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const log = env.store.logPayment;
  env.store.logPayment = async (entry) => {
    await log(entry);
    env.store.logPayment = log;
    await reserve(env);
  };
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.deepEqual(env.charges, []);
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  assert.deepEqual(env.charges, []);
});

test("청구 요청이 결제사에 가 있는 동안 예약하면 승인은 기간 끝 해지로, 거절은 바로 해지로 반영한다", async () => {
  for (const [reply, status, tier] of [
    [undefined, "canceled", "pro"],
    ["PAYMENT_FAILED", "expired", "free"],
    ["FORBIDDEN_CONSECUTIVE_REQUEST", "expired", "free"],
    ["PORTONE_UNAUTHORIZED", "expired", "free"],
  ] as const) {
    const env = setup();
    await subscribe(env);
    env.advance(TRIAL_DAYS);
    const { chargeBillingKey } = env.gateway;
    env.next.charge = reply;
    env.gateway.chargeBillingKey = async (...args) => {
      await reserve(env);
      return chargeBillingKey(...args);
    };
    await env.service.runDue();
    assert.equal(env.row().status, status, reply);
    assert.equal(env.row().cancelRequestedAt, null);
    assert.equal(env.row().billingKey, null);
    assert.equal(env.profile.tier, tier);
    await runMonths(env);
    assert.deepEqual(env.charges, [ORDER], reply);
  }
});

test("승인 결과를 반영하기 바로 전에 예약해도 다음 달에 청구되는 구독으로 남지 않는다", async () => {
  const env = await pendingEnv("lost");
  const finish = env.store.finishPayment;
  env.store.finishPayment = async (...args) => {
    await finish(...args);
    env.store.finishPayment = finish;
    await reserve(env);
  };
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "canceled");
  await runMonths(env);
  assert.deepEqual([...env.remote.keys()], [ORDER]);
});

test("예약하려는 순간 결과가 먼저 반영됐으면 다시 읽어 보통 해지로 처리한다", async () => {
  for (const charge of ["lost", "down"] as const) {
    const env = await pendingEnv(charge);
    const { update } = env.store;
    env.store.update = async (userId, patch, guard) => {
      if (patch.cancelRequestedAt) {
        env.store.update = update;
        if (charge === "down") env.advance(1); // 결제가 없다는 답을 믿을 만큼 지난 뒤다.
        await env.service.runDue();
      }
      return update(userId, patch, guard);
    };
    const result = await env.service.cancel(USER);
    assert.ok(result.ok);
    // 결제되지 않았으면 체험이 이미 끝나 남은 기간이 없다.
    assert.equal(result.summary.status, charge === "lost" ? "canceled" : "expired");
    assert.equal(result.summary.cancelRequested, false);
    assert.equal(env.row().billingKey, null);
    await runMonths(env);
    assert.equal(env.remote.size, charge === "lost" ? 1 : 0);
  }
});

test("예약과 청구 작업 두 개가 동시에 돌아도 한 번만 결제되고 해지로 끝난다", async () => {
  for (const charge of ["lost", "down"] as const) {
    const env = await pendingEnv(charge);
    env.advance(1);
    const [canceled] = await Promise.all([env.service.cancel(USER), env.service.runDue(), env.service.runDue()]);
    assert.ok(canceled.ok);
    env.advance(1);
    await Promise.all([env.service.runDue(), env.service.runDue()]);
    assert.ok(["canceled", "expired"].includes(env.row().status), env.row().status);
    assert.equal(env.row().billingKey, null);
    await runMonths(env);
    assert.ok(env.remote.size <= 1);
    assert.equal(env.row().status, "expired");
    assert.equal(env.profile.tier, "free");
  }
});

test("예약된 주문을 두 실행이 함께 확인하면 하나만 반영한다", async () => {
  const env = await pendingEnv("lost");
  await reserve(env);
  env.advance(1);
  const [first, second] = await Promise.all([env.service.runDue(), env.service.runDue()]);
  assert.deepEqual([first.paid + second.paid, first.busy + second.busy], [1, 1]);
  assert.equal(env.row().status, "canceled");
});

test("예약해 둔 결제가 전액 환불되면 바로 끝내고, 웹훅은 결과가 정해질 때까지 미룬다", async () => {
  const env = await pendingEnv("lost");
  await reserve(env);
  env.cancelRemote(ORDER);
  assert.deepEqual(await reconcileOrder(env.deps, ORDER), { kind: "payment_pending" });
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  assert.equal(env.row().status, "expired");
  assert.equal(env.row().cancelRequestedAt, null);
  assert.equal(env.row().billingKey, null);
  assert.equal(env.payment().refundedAmount, 3900);
  assert.equal(await env.openApp(), "free");
});

test("승인 기록과 구독 반영 사이에 예약한 결제가 환불돼도 예약을 비우고 끝낸다", async () => {
  const env = await pendingEnv("lost");
  await reserve(env);
  const finish = env.store.finishPayment;
  env.store.finishPayment = async (...args) => {
    await finish(...args);
    env.cancelRemote(ORDER);
    assert.equal((await reconcileOrder(env.deps, ORDER)).kind, "applied");
  };
  env.advance(1);
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.equal(env.row().cancelRequestedAt, null);
  assert.equal(await env.openApp(), "free");
});

test("예약 뒤에는 카드를 바꿀 수 없다", async () => {
  const env = await pendingEnv("down");
  await reserve(env);
  assert.deepEqual(await env.service.prepareCardChange(USER), { ok: false, reason: "payment_in_progress" });
});

// ── 재가입 ──────────────────────────────────────────────────────

test("재가입 결제를 확인하는 중에 예약하면, 결제됐을 때는 그 기간 끝까지 Pro 를 연다", async () => {
  const env = await rejoinEnv("lost");
  await reserve(env);
  assert.equal(await env.openApp(), "free", "확인 전에는 Pro 를 열지 않는다");
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "canceled");
  assert.equal(env.profile.tier, "pro");
  await runMonths(env);
  assert.equal(env.row().status, "expired");
  assert.equal(env.profile.tier, "free");
  assert.deepEqual(env.charges, [ORDER]);
});

test("재가입 결제를 확인하는 중에 예약하고 결제되지 않았으면 카드만 지우고 끝낸다", async () => {
  const env = await rejoinEnv("down");
  await reserve(env);
  env.advance(1);
  await env.service.runDue();
  const row = env.row();
  assert.equal(row.status, "expired");
  assert.deepEqual([row.billingKey, row.cardLabel, row.pendingOrderId, row.cancelRequestedAt, row.planOffAt], [null, null, null, null, null]);
  assert.equal(env.deleted.length, 1);
  assert.deepEqual(env.charges, [ORDER]);
});

test("재가입 요청이 청구하는 동안 다른 화면에서 예약해도 결과에 맞춰 해지된다", async () => {
  for (const reply of [undefined, "PAYMENT_FAILED", "FORBIDDEN_CONSECUTIVE_REQUEST"] as const) {
    const env = setup();
    await env.service.prepare(account, "month");
    env.rows.set(USER, { ...env.row(), status: "expired", trialUsed: true });
    const { chargeBillingKey } = env.gateway;
    env.next.charge = reply;
    env.gateway.chargeBillingKey = async (...args) => {
      await reserve(env);
      return chargeBillingKey(...args);
    };
    const result = await subscribe(env);
    assert.equal(result.ok, reply === undefined, reply);
    assert.equal(env.row().status, reply ? "expired" : "canceled");
    assert.deepEqual([env.row().billingKey, env.row().pendingOrderId, env.row().cancelRequestedAt], [null, null, null]);
    assert.equal(env.profile.tier, reply ? "free" : "pro");
    assert.equal(env.deleted.length, 1);
  }
});

test("예약으로 끝난 뒤 다시 가입하면 예약이 남지 않고 다음 달에도 결제되는 구독이 된다", async () => {
  for (const charge of ["lost", "down"] as const) {
    const env = await pendingEnv(charge);
    await reserve(env);
    env.advance(1);
    await env.service.runDue();
    const again = await subscribe(env);
    assert.deepEqual(again, { ok: true, status: "active" });
    assert.equal(env.row().cancelRequestedAt, null);
    env.advance(32);
    await env.service.runDue();
    assert.equal(env.row().status, "active");
    assert.equal(env.profile.tier, "pro");
    assert.equal(env.remote.size, 2);
  }
});

test("확인이 끝나기 전에는 다시 가입할 수 없고 예약도 그대로다", async () => {
  const env = await rejoinEnv("down");
  await reserve(env);
  const { customerKey } = env.row();
  assert.deepEqual(await env.service.confirm(account, { authKey: newAuthKey(), customerKey, billing: "month", ticket: null }), { ok: false, reason: "pending" });
  assert.notEqual(env.row().cancelRequestedAt, null);
});

test("확인 중인 결제가 없으면 예약하지 않고 바로 해지한다", async () => {
  const env = await paidEnv();
  const result = await env.service.cancel(USER);
  assert.ok(result.ok);
  assert.deepEqual([result.summary.status, result.summary.pending, result.summary.cancelRequested], ["canceled", false, false]);
});

test("예약하지 않았으면 결제되지 않은 것을 확인한 뒤 새 주문으로 청구한다", async () => {
  const env = await pendingEnv("down");
  env.advance(1);
  assert.equal((await env.service.runDue()).retry, 1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.charges, [ORDER, "pro_order_0002"]);
  assert.equal(env.row().status, "active");
});

test("저장소는 예약 시각을 읽고 쓰며, 비어 있을 때만 바꾸라는 조건을 IS NULL 로 보낸다", async () => {
  const calls: Array<{ params: URLSearchParams; body: unknown }> = [];
  const admin = createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        calls.push({ params: new URL(String(input)).searchParams, body: init?.body ? JSON.parse(String(init.body)) : null });
        return Response.json([{ user_id: USER, status: "active", cancel_requested_at: "2026-12-27T03:00:00+00:00" }]);
      },
    },
  });
  const store = createSupabaseBillingStore(admin);
  assert.equal((await store.get(USER))?.cancelRequestedAt, "2026-12-27T03:00:00+00:00");
  await store.update(USER, { cancelRequestedAt: "2026-12-27T03:00:00.000Z" }, { pendingOrderId: ORDER, cancelRequestedAt: null });
  assert.deepEqual(calls[1].body, { cancel_requested_at: "2026-12-27T03:00:00.000Z" });
  assert.equal(calls[1].params.get("cancel_requested_at"), "is.null");
  await store.update(USER, { cancelRequestedAt: null }, { cancelRequestedAt: "2026-12-27T03:00:00+00:00" });
  assert.deepEqual(calls[2].body, { cancel_requested_at: null });
  assert.equal(calls[2].params.get("cancel_requested_at"), "eq.2026-12-27T03:00:00+00:00");
});

test("예약 여부는 화면에 참·거짓으로만 보낸다", async () => {
  const env = await pendingEnv("down");
  assert.equal((await env.service.status(account)).cancelRequested, false);
  await reserve(env);
  const summary = await createBillingService(env.deps).status(account);
  assert.equal(summary.cancelRequested, true);
  assert.ok(!("cancelRequestedAt" in summary) && !("billingKey" in summary));
});
