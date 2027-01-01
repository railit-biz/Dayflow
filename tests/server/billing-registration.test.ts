// 가입 완료 주소(/api/billing/confirm)가 다시 열릴 때. 같은 주소에는 같은 빌링키가 들어 있으므로,
// 등록을 시작한 때와 구독이 달라졌으면 그 주소로는 아무것도 하지 않는지 본다.
import assert from "node:assert/strict";
import test from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { createSupabaseBillingStore } from "@/lib/billing/store";
import { account, newAuthKey, setup, type Env } from "./billing-fake";

const USER = "user-1";
const CLOSED = { ok: false, reason: "registration_closed" };
const AT_ONCE = 1 / 86_400_000;

/** 등록창에서 돌아올 주소. 부를 때마다 그 주소를 다시 연 것과 같다. */
async function address(env: Env, { legacy = false } = {}) {
  const prepared = await env.service.prepare({ ...account, tier: env.profile.tier }, "month");
  assert.ok(prepared.ok);
  const input = { authKey: newAuthKey(), customerKey: prepared.customerKey, billing: "month" as const, ticket: legacy ? null : prepared.ticket };
  return () => env.service.confirm({ ...account, tier: env.profile.tier }, input);
}

/** 체험을 쓰고 끝나서 등록하면 바로 청구하는 계정. */
async function rejoinable() {
  const env = setup();
  assert.ok((await (await address(env))()).ok);
  await env.service.cancel(USER);
  env.advance(TRIAL_DAYS + 1);
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  return env;
}

async function staysClosed(env: Env, open: () => Promise<unknown>) {
  const before = env.row();
  const { tier } = env.profile;
  const sent = env.charges.length;
  assert.deepEqual(await open(), CLOSED);
  assert.deepEqual(env.row(), before);
  assert.equal(env.profile.tier, tier);
  for (let day = 0; day < 40; day += 1) {
    env.advance(1);
    await env.service.runDue();
  }
  assert.equal(env.charges.length, sent, "해지한 사람을 청구하지 않는다");
  assert.equal(env.profile.tier, "free");
}

test("체험을 해지한 뒤 가입 주소가 다시 열려도 구독이 재개되지 않는다", async () => {
  const env = setup();
  const open = await address(env);
  assert.deepEqual(await open(), { ok: true, status: "trialing" });
  assert.deepEqual(await open(), { ok: false, reason: "already_subscribed" });
  await env.service.cancel(USER);
  await staysClosed(env, open);
});

test("결제하고 해지한 뒤에는 기간이 남았든 끝났든 가입 주소가 다시 열리지 않는다", async () => {
  for (const wait of [1, 40]) {
    const env = await rejoinable();
    const open = await address(env);
    assert.deepEqual(await open(), { ok: true, status: "active" });
    await env.service.cancel(USER);
    env.advance(wait);
    await env.service.runDue();
    await staysClosed(env, open);
    assert.equal(env.remote.size, 1);
  }
});

test("해지 → 재개 → 해지로 등록 전과 같은 상태가 돼도 재개 주소는 다시 열리지 않는다", async () => {
  const env = await rejoinable();
  await (await address(env))();
  await env.service.cancel(USER);
  const before = env.row();
  const open = await address(env);
  assert.deepEqual(await open(), { ok: true, status: "active" });
  await env.service.cancel(USER);
  assert.deepEqual({ ...env.row(), updatedAt: "" }, { ...before, updatedAt: "" });
  await staysClosed(env, open);
});

test("결제가 거절된 재가입 주소를 다시 열어도 또 청구하지 않고, 새로 등록하면 된다", async () => {
  const env = await rejoinable();
  const open = await address(env);
  env.next.charge = "PAYMENT_FAILED";
  assert.equal((await open()).ok, false);
  assert.deepEqual(await open(), CLOSED);
  assert.equal(env.charges.length, 1);
  assert.deepEqual(await (await address(env))(), { ok: true, status: "active" });
});

test("등록창이 열린 사이 남은 기간이 끝나면, 지금 결제되지 않는다고 안내한 등록으로 청구하지 않는다", async () => {
  const env = setup();
  await (await address(env))();
  await env.service.cancel(USER);
  const open = await address(env);
  env.advance(TRIAL_DAYS + 1);
  await env.service.runDue();
  assert.deepEqual(await open(), CLOSED);
  assert.deepEqual(env.charges, []);
});

test("카드를 발급받는 사이 다른 요청이 재개하고 해지까지 끝냈으면 지운 카드를 다시 저장하지 않는다", async () => {
  const env = setup();
  await (await address(env))();
  await env.service.cancel(USER);
  const open = await address(env);
  const { issueBillingKey } = env.gateway;
  env.gateway.issueBillingKey = async (...args) => {
    env.gateway.issueBillingKey = issueBillingKey;
    assert.ok((await open()).ok);
    await env.service.cancel(USER);
    return issueBillingKey(...args);
  };
  assert.equal((await open()).ok, false);
  assert.equal(env.row().status, "canceled");
  assert.equal(env.row().billingKey, null);
});

// ── 막으면 안 되는 경우 ─────────────────────────────────────────

test("카드 발급 응답을 잃은 가입은 같은 주소를 다시 열어 마친다", async () => {
  for (const start of [async () => setup(), rejoinable]) {
    const env = await start();
    const open = await address(env);
    env.next.issue = "lost";
    assert.deepEqual(await open(), { ok: false, reason: "gateway_unavailable" });
    env.advance(0.01);
    assert.ok((await open()).ok);
    assert.equal(env.profile.tier, "pro");
  }
});

test("카드를 저장한 직후 끊긴 재가입은 같은 주소를 다시 열어 청구까지 마친다", async () => {
  const env = await rejoinable();
  const open = await address(env);
  const { update } = env.store;
  env.store.update = async (userId, patch, guard) => {
    if (patch.pendingOrderId) throw new Error("함수가 끊겼다");
    return update(userId, patch, guard);
  };
  await assert.rejects(open);
  env.store.update = update;
  assert.notEqual(env.row().billingKey, null);
  assert.deepEqual(await open(), { ok: true, status: "active" });
  assert.equal(env.charges.length, 1);

  // 다른 등록 주소로는 이 카드를 바꾸지 않는다.
  const other = await rejoinable();
  const stale = await address(other);
  await other.store.update(USER, { billingKey: "billing-key-saved" });
  assert.deepEqual(await stale(), CLOSED);
  assert.equal(other.row().billingKey, "billing-key-saved");
  assert.deepEqual(other.charges, []);
});

test("청구하는 동안 같은 주소가 또 열리면 결과를 기다리고 카드를 지우지 않는다", async () => {
  const env = await rejoinable();
  const open = await address(env);
  const { chargeBillingKey } = env.gateway;
  const deleted = env.deleted.length;
  env.gateway.chargeBillingKey = async (...args) => {
    assert.deepEqual(await open(), { ok: false, reason: "pending" });
    return chargeBillingKey(...args);
  };
  assert.deepEqual(await open(), { ok: true, status: "active" });
  assert.deepEqual(await open(), { ok: false, reason: "already_subscribed" });
  assert.equal(env.deleted.length, deleted);
});

test("등록창을 두 번 열어도 먼저 연 창으로 등록할 수 있다", async () => {
  const env = setup();
  const first = await address(env);
  env.advance(AT_ONCE);
  await address(env);
  assert.ok((await first()).ok);
});

test("값이 없는 옛 주소는 첫 가입만 받고, 해지했을 수 있는 계정이면 카드를 발급하지 않는다", async () => {
  const env = setup();
  const open = await address(env, { legacy: true });
  assert.deepEqual(await open(), { ok: true, status: "trialing" });
  assert.deepEqual(await open(), { ok: false, reason: "already_subscribed" });
  await env.service.cancel(USER);
  env.gateway.issueBillingKey = async () => assert.fail("카드를 발급하지 않아야 한다");
  await staysClosed(env, open);
  await staysClosed(env, await address(env, { legacy: true }));
});

test("저장소는 행이 바뀐 시각을 그대로 읽고, 그 시각일 때만 바꾸라는 조건으로 보낸다", async () => {
  const calls: URLSearchParams[] = [];
  const updatedAt = "2026-12-27T03:00:00.123456+00:00";
  const store = createSupabaseBillingStore(createClient<Database>("https://db.invalid", "test-service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        calls.push(new URL(String(input)).searchParams);
        return Response.json([{ user_id: USER, status: "canceled", updated_at: updatedAt }]);
      },
    },
  }));
  assert.equal((await store.get(USER))?.updatedAt, updatedAt);
  await store.update(USER, { failedCount: 0 }, { updatedAt });
  assert.equal(calls[1].get("updated_at"), `eq.${updatedAt}`);
});
