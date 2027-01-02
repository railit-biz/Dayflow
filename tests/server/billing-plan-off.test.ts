// 구독이 끝났는데 플랜을 내리지 못한 경우. 청구 작업이 이어서 내리되 다른 경로로 받은 Pro 는 건드리지 않는다.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { PORTONE_KEYS } from "@/lib/billing/portone";
import { reconcileOrder } from "@/lib/billing/reconcile";
import { billingDepsFromEnv } from "@/lib/billing/server";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { paidEnv, setup, subscribe, type Env } from "./billing-fake";

/** 구독을 끝내는 네 경로. 플랜 저장이 막힌 채로 끝난다. */
const endings: Record<string, () => Promise<Env>> = {
  "세 번 실패해 만료": async () => {
    const env = setup();
    await subscribe(env);
    env.advance(TRIAL_DAYS);
    for (let day = 0; day < 3; day += 1) {
      env.next.charge = "PAYMENT_FAILED";
      env.profile.down = day === 2;
      await env.service.runDue();
      if (day < 2) env.advance(1);
    }
    return env;
  },
  "해지 기간 종료": async () => {
    const env = await paidEnv();
    await env.service.cancel("user-1");
    env.advance(32);
    env.profile.down = true;
    await env.service.runDue();
    return env;
  },
  "밀린 결제를 즉시 해지": async () => {
    const env = setup();
    await subscribe(env);
    env.advance(TRIAL_DAYS);
    env.next.charge = "PAYMENT_FAILED";
    await env.service.runDue();
    env.profile.down = true;
    assert.ok((await env.service.cancel("user-1")).ok, "플랜을 못 내려도 해지는 끝난다");
    return env;
  },
  "전액 환불": async () => {
    const env = await paidEnv();
    env.advance(1);
    env.cancelRemote("pro_order_0001");
    env.profile.down = true;
    assert.deepEqual(await reconcileOrder(env.deps, "pro_order_0001"), { kind: "apply_failed", step: "plan" });
    return env;
  },
};

for (const [name, end] of Object.entries(endings)) {
  test(`${name}: 플랜을 내리지 못하면 다음 청구 작업이 한 번 내리고, 그 뒤에 받은 Pro 는 그대로 둔다`, async () => {
    const env = await end();
    assert.equal(env.row().status, "expired");
    assert.equal(env.profile.tier, "pro");
    env.advance(1);
    assert.equal((await env.service.runDue()).errors, 1, "여전히 실패하면 남겨 둔다");
    env.profile.down = false;
    env.advance(1);
    assert.equal((await env.service.runDue()).ended, 1);
    assert.equal(env.profile.tier, "free");
    assert.equal(env.row().planOffAt, null);

    // 운영자가 plan 만 바꿔 직접 준 Pro. 바뀐 시각은 그대로다.
    env.profile.tier = "pro";
    for (let day = 0; day < 5; day += 1) {
      env.advance(1);
      assert.equal((await env.service.runDue()).ended, 0);
    }
    await reconcileOrder(env.deps, "pro_order_0001");
    assert.equal(env.profile.tier, "pro");
  });

  test(`${name}: 플랜을 내리기 전에 다른 경로로 Pro 를 받았으면 내리지 않는다`, async () => {
    const env = await end();
    env.profile.down = false;
    env.advance(0.5);
    assert.equal(await env.deps.setPlan("user-1", "pro", env.now()), true); // 운영자가 준 Pro
    env.advance(0.5);
    await env.service.runDue();
    assert.equal(env.profile.tier, "pro");
    assert.equal(env.row().planOffAt, null, "더 할 일이 없다");
  });

  test(`${name}: 플랜을 내리는 중에 재가입해도 새 Pro 를 내리지 않는다`, async () => {
    const env = await end();
    env.profile.down = false;
    env.advance(1);
    const ending = env.store.ending;
    env.store.ending = async (...args) => {
      const rows = await ending(...args);
      // 청구 작업이 목록을 읽은 직후 재가입이 끝난다.
      env.profile.tier = "free";
      assert.deepEqual(await subscribe(env), { ok: true, status: "active" });
      return rows;
    };
    await env.service.runDue();
    assert.equal(env.profile.tier, "pro");
    assert.equal(env.row().status, "active");
    assert.equal(env.row().planOffAt, null);
  });
}

test("플랜은 내렸는데 완료 기록만 실패하면 다음 실행이 마저 비운다", async () => {
  const env = await paidEnv();
  await env.service.cancel("user-1");
  env.advance(32);
  const update = env.store.update;
  env.store.update = async (userId, patch, guard) => {
    if (patch.planOffAt === null) throw new Error("db down");
    return update(userId, patch, guard);
  };
  assert.equal((await env.service.runDue()).ended, 1);
  assert.equal(env.profile.tier, "free");
  env.store.update = update;
  await env.service.runDue();
  assert.equal(env.row().planOffAt, null);
});

test("환불은 카드 삭제가 끝나지 않아도 플랜을 먼저 내린다", async () => {
  const env = await paidEnv();
  env.cancelRemote("pro_order_0001");
  let tier: string | undefined;
  env.gateway.deleteBillingKey = async () => {
    tier = env.profile.tier;
    return { ok: false, kind: "unknown", reason: "network" };
  };
  assert.equal((await reconcileOrder(env.deps, "pro_order_0001")).kind, "applied");
  assert.equal(tier, "free");
});

test("저장소는 끝난 해지와 내리지 못한 플랜을 함께 읽고, 기록한 시각이 그대로일 때만 비운다", async () => {
  const calls: Array<{ params: URLSearchParams; body: unknown }> = [];
  const admin = createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        calls.push({ params: new URL(String(input)).searchParams, body: init?.body ? JSON.parse(String(init.body)) : null });
        return Response.json([{ user_id: "user-1", status: "expired", plan_off_at: "2026-12-26T03:00:00+00:00" }]);
      },
    },
  });
  const store = createSupabaseBillingStore(admin);
  const [row] = await store.ending(new Date("2026-12-26T03:00:00Z"), 10);
  assert.equal(row.planOffAt, "2026-12-26T03:00:00+00:00");
  assert.equal(calls[0].params.get("or"), "(and(status.eq.canceled,current_period_end.lte.2026-12-26T03:00:00.000Z),plan_off_at.not.is.null)");
  await store.update("user-1", { planOffAt: null }, { planOffAt: row.planOffAt });
  assert.deepEqual(calls[1].body, { plan_off_at: null });
  assert.equal(calls[1].params.get("plan_off_at"), "eq.2026-12-26T03:00:00+00:00");
});

test("이미 더 늦은 변경이 있으면 플랜 반영을 끝난 것으로, DB 오류면 다시 할 것으로 본다", async (t: TestContext) => {
  const env = { ...Object.fromEntries(PORTONE_KEYS.map((key) => [key, "x"])), NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "local-service-role" };
  const before = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  let down = false;
  t.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    if (down) return Response.json({ message: "down" }, { status: 500 });
    // 갱신은 0행, 조회에는 프로필이 있다. plan-sync 가 stale 로 본다.
    return Response.json(init?.method === "PATCH" ? [] : [{ id: "user-1" }]);
  });
  const deps = billingDepsFromEnv();
  assert.ok(deps);
  assert.equal(await deps.setPlan("user-1", "free", new Date()), true);
  down = true;
  assert.equal(await deps.setPlan("user-1", "free", new Date()), false);
});

for (const down of [false, true]) {
  test(`상태를 조회하는 사이에 해지가 끝나면 Pro 를 남기지 않는다 (플랜 저장 ${down ? "실패" : "성공"})`, async () => {
    const env = setup();
    await subscribe(env);
    env.advance(TRIAL_DAYS);
    env.next.charge = "PAYMENT_FAILED";
    await env.service.runDue();
    env.profile.tier = "free";

    // 조회가 구독을 읽고 Pro 를 켜기 직전에 해지가 끝까지 진행된다. 플랜 시각이 지워져 옛 변경을 막지 못한다.
    const { setPlan } = env.deps;
    let raced = false;
    env.deps.setPlan = async (userId, tier, at) => {
      if (tier === "pro" && !raced) {
        raced = true;
        assert.ok((await env.service.cancel("user-1")).ok);
        env.profile.at = 0;
        const saved = await setPlan(userId, tier, at);
        env.profile.down = down;
        return saved;
      }
      return setPlan(userId, tier, at);
    };
    assert.equal((await env.service.status({ userId: "user-1", email: "local@example.invalid", tier: "free" })).status, "expired");
    if (down) {
      assert.equal(env.profile.tier, "pro");
      env.profile.down = false;
      assert.equal((await env.service.runDue()).ended, 1, "청구 작업이 이어서 내린다");
    }
    assert.equal(env.profile.tier, "free");
    assert.equal(env.row().planOffAt, null);
  });
}
