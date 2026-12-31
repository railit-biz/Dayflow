// 청구가 계속 미뤄질 때. 유예(GRACE_MS)가 지나면 Pro 를 끄되, 청구해 보지도 않은 사람과 결과를 모르는 주문은 버리지 않는다.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { GRACE_MS } from "@/lib/billing/cycle";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { DAY, paidEnv, setup, subscribe, type Env } from "./billing-fake";

const ORDER = "pro_order_0001";
const GRACE_DAYS = GRACE_MS / DAY;

/** 체험이 끝나 오늘 첫 청구를 해야 하는 구독. */
async function dueToday() {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  return env;
}

/** 매일 같은 응답을 받으며 청구 작업을 돌린다. */
async function runDaily(env: Env, days: number, charge?: string) {
  for (let day = 0; day < days; day += 1) {
    env.next.charge = charge;
    await env.service.runDue();
    env.advance(1);
  }
}

const quiet = (t: TestContext) => {
  for (const level of ["error", "warn"] as const) t.mock.method(console, level, () => undefined);
};

test("일시적인 거절이 되풀이되면 유예까지는 Pro 를 유지하고, 지나면 만료하고 카드를 지운다", async (t) => {
  quiet(t);
  const env = await dueToday();
  const key = env.row().billingKey;
  await runDaily(env, GRACE_DAYS, "PROVIDER_ERROR");
  assert.equal(env.row().status, "trialing");
  assert.equal(env.profile.tier, "pro");

  env.next.charge = "PROVIDER_ERROR";
  assert.equal((await env.service.runDue()).expired, 1);
  const { status, billingKey, cardLabel, nextChargeAt, pendingOrderId, planOffAt } = env.row();
  assert.deepEqual({ status, billingKey, cardLabel, nextChargeAt, pendingOrderId, planOffAt }, {
    status: "expired", billingKey: null, cardLabel: null, nextChargeAt: null, pendingOrderId: null, planOffAt: null,
  });
  assert.deepEqual(env.deleted, [key]);
  assert.equal(await env.openApp(), "free");
  const sent = env.charges.length;
  env.advance(1);
  await runDaily(env, 40);
  assert.equal(env.charges.length, sent, "만료한 뒤에는 청구하지 않는다");
  assert.deepEqual(await subscribe(env), { ok: true, status: "active" });
});

test("결과를 모르는 청구가 유예를 넘기면 주문은 붙잡아 두고 플랜만 내리고, 나중에 승인되면 다시 켠다", async (t) => {
  quiet(t);
  const env = await dueToday();
  await runDaily(env, GRACE_DAYS, "down");
  assert.equal(env.profile.tier, "pro");
  for (let day = 0; day < 3; day += 1) {
    env.next.charge = "down";
    assert.equal((await env.service.runDue()).unknown, 1);
    assert.equal(env.row().status, "trialing");
    assert.equal(env.row().pendingOrderId, ORDER);
    assert.notEqual(env.row().billingKey, null);
    assert.equal(env.row().planOffAt, null, "플랜을 내렸으면 할 일이 남지 않는다");
    assert.equal(await env.openApp(), "free", "상태 조회가 되살리지 않는다");
    env.advance(1);
  }
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(new Set(env.charges), new Set([ORDER]));
  assert.equal(env.row().status, "active");
  assert.equal(env.profile.tier, "pro");
  assert.equal(env.row().currentPeriodEnd, env.payment().periodEnd);
});

test("플랜을 내린 뒤 주문이 거절로 확인되면 그 실행에서 만료한다", async (t) => {
  quiet(t);
  const env = await dueToday();
  await runDaily(env, GRACE_DAYS + 1, "down");
  // 다시 물은 주문의 일시 거절은 확실한 답이 아니라 주문을 버리지 않는다.
  env.next.charge = "PROVIDER_ERROR";
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().pendingOrderId, ORDER);
  env.next.charge = "REJECT_CARD_PAYMENT";
  assert.equal((await env.service.runDue()).expired, 1);
  assert.equal(env.row().status, "expired");
  assert.equal(env.profile.tier, "free");
});

test("플랜을 내린 뒤 다른 경로로 받은 Pro 는 다음 실행이 내리지 않는다", async (t) => {
  quiet(t);
  const env = await dueToday();
  await runDaily(env, GRACE_DAYS + 1, "down");
  assert.equal(env.profile.tier, "free");
  assert.equal(await env.deps.setPlan("user-1", "pro", env.now()), true);
  await runDaily(env, 3, "down");
  assert.equal(env.profile.tier, "pro");
});

test("플랜을 내리지 못하면 기록이 남아 다음 실행이 내린다", async (t) => {
  quiet(t);
  const env = await dueToday();
  await runDaily(env, GRACE_DAYS, "down");
  env.profile.down = true;
  env.next.charge = "down";
  await env.service.runDue();
  assert.notEqual(env.row().planOffAt, null);
  assert.equal(env.profile.tier, "pro");
  env.profile.down = false;
  env.next.charge = "down";
  assert.equal((await env.service.runDue()).ended, 1);
  assert.equal(env.profile.tier, "free");
  assert.equal(env.row().pendingOrderId, ORDER);
});

test("플랜을 내리는 사이 다른 실행이 승인을 반영하면 Pro 가 남는다", async (t) => {
  quiet(t);
  const env = await dueToday();
  await runDaily(env, GRACE_DAYS, "down");
  const { update } = env.store;
  env.store.update = async (userId, patch, guard) => {
    const changed = await update(userId, patch, guard);
    if (patch.planOffAt) {
      env.store.update = update;
      env.advance(1 / DAY);
      assert.equal((await env.service.runDue()).paid, 1);
    }
    return changed;
  };
  env.next.charge = "down";
  await env.service.runDue();
  assert.equal(env.row().status, "active");
  assert.equal(env.row().planOffAt, null);
  assert.equal(env.profile.tier, "pro");
});

// ── 청구 작업이 며칠 멈췄다가 다시 돈 첫 실행 ───────────────────

test("청구 작업이 열흘 멈췄다가 돌아도 먼저 청구하고, 성공하면 만료하지 않는다", async (t) => {
  quiet(t);
  for (const start of [dueToday, async () => {
    const env = await paidEnv();
    env.advance(31);
    return env;
  }]) {
    const env = await start();
    env.advance(10);
    assert.equal((await env.service.runDue()).paid, 1);
    assert.equal(env.row().status, "active");
    assert.equal(env.profile.tier, "pro");
    assert.deepEqual(env.deleted, []);
  }
});

for (const [name, charge] of [["일시 거절", "PROVIDER_ERROR"], ["카드 거절", "REJECT_CARD_PAYMENT"], ["모름", "down"]] as const) {
  test(`다시 돈 첫 청구가 ${name}이어도 바로 끝내지 않고 다음 날 한 번 더 청구한다`, async (t) => {
    quiet(t);
    const env = await dueToday();
    env.advance(10);
    env.next.charge = charge;
    const counts = await env.service.runDue();
    assert.equal(counts.expired, 0);
    assert.equal(env.profile.tier, "pro");
    // 같은 날 다시 실행해도 마찬가지다.
    env.next.charge = charge;
    await env.service.runDue();
    assert.equal(env.profile.tier, "pro");

    assert.notEqual(env.row().billingKey, null);
    env.advance(1);
    env.next.charge = charge;
    await env.service.runDue();
    assert.equal(env.profile.tier, "free", "다음 날도 안 되면 끝낸다");
    assert.equal(env.row().status, charge === "down" ? "trialing" : "expired");
  });
}

test("시간이 모자라거나 키 문제로 청구해 보지 못한 구독은 유예가 지나도 끝내지 않는다", async (t) => {
  quiet(t);
  const env = await dueToday();
  env.rows.set("user-2", { ...env.row(), userId: "user-2", customerKey: "customer-key-2222-2222-2222", billingKey: "billing-key-2" });
  env.advance(10);
  const before = [env.row(), env.rows.get("user-2")];
  assert.equal((await env.service.runDue({ budgetMs: -1 })).skipped, 2);
  assert.deepEqual([env.row(), env.rows.get("user-2")], before);
  for (let day = 0; day < 3; day += 1) {
    env.next.charge = "UNAUTHORIZED_KEY";
    assert.equal((await env.service.runDue()).halted, true);
    env.advance(1);
  }
  assert.deepEqual([env.row().status, env.rows.get("user-2")!.status], ["trialing", "trialing"]);
  assert.equal(env.profile.tier, "pro");
  assert.equal((await env.service.runDue()).paid, 2);
});

test("저장소는 이 기간에 처음 청구해 본 시각을 읽는다", async () => {
  const calls: URL[] = [];
  let rows: Array<{ created_at: string }> = [{ created_at: "2026-12-26T03:00:01+00:00" }];
  const store = createSupabaseBillingStore(createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => { calls.push(new URL(String(input))); return Response.json(rows); } },
  }));
  const since = new Date("2026-12-25T03:00:00Z");
  assert.equal(await store.firstAttemptAt("user-1", since), "2026-12-26T03:00:01+00:00");
  const params = calls[0].searchParams;
  assert.deepEqual(
    [calls[0].pathname, params.get("user_id"), params.get("created_at"), params.get("order"), params.get("limit")],
    ["/rest/v1/billing_payments", "eq.user-1", "gte.2026-12-25T03:00:00.000Z", "created_at.asc", "1"],
  );
  rows = [];
  assert.equal(await store.firstAttemptAt("user-1", since), null);
});
