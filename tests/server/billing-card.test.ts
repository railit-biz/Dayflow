// 결제 카드 변경. 카드만 바뀌고 구독 상태·결제일·체험·실패 횟수는 그대로인지 본다.
import assert from "node:assert/strict";
import test from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { createCardConfirmHandler, createCardPrepareHandler } from "@/lib/billing/card-change";
import type { BillingSubscription } from "@/lib/billing/cycle";
import { createTossClient } from "@/lib/billing/toss";
import { newAuthKey, paidEnv, setup, subscribe, type Env } from "./billing-fake";

const USER = "user-1";
const rejected = (code: string) => ({ ok: false, kind: "rejected", status: 400, code, message: "" }) as const;

/** 카드 변경창에서 돌아올 때 주소에 담기는 값. */
async function begin(env: Env, authKey = newAuthKey()) {
  const prepared = await env.service.prepareCardChange(USER);
  assert.ok(prepared.ok);
  return { authKey, customerKey: prepared.customerKey, ticket: prepared.ticket };
}

async function change(env: Env) {
  return env.service.changeCard(USER, await begin(env));
}

/** 카드가 아닌 값. */
const rest = ({ billingKey: _key, cardLabel: _label, updatedAt: _at, ...others }: BillingSubscription) => others;

/** 체험이 끝난 날 결제가 한 번 거절된 상태. */
async function pastDueEnv() {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "REJECT_CARD_PAYMENT";
  await env.service.runDue();
  assert.equal(env.row().status, "past_due");
  return env;
}

const renewing: Record<string, () => Promise<Env>> = {
  trialing: async () => {
    const env = setup();
    await subscribe(env);
    return env;
  },
  active: () => paidEnv(),
  past_due: pastDueEnv,
};

for (const [status, make] of Object.entries(renewing)) {
  test(`${status}: 카드만 바꾸고 기존 카드를 지우며 바로 청구하지 않는다`, async () => {
    const env = await make();
    const before = env.row();
    const charges = env.charges.length;
    assert.equal(before.status, status);
    assert.deepEqual(await change(env), { ok: true });
    assert.deepEqual(rest(env.row()), rest(before));
    assert.notEqual(env.row().billingKey, before.billingKey);
    assert.notEqual(env.row().cardLabel, before.cardLabel);
    assert.match(env.row().cardLabel!, /^현대 신용카드/);
    assert.deepEqual(env.deleted, [before.billingKey]);
    assert.equal(env.charges.length, charges);
    assert.equal(env.profile.tier, "pro");
  });
}

test("바꾼 뒤 청구 작업은 새 카드로 원래 날짜에 한 번만 청구한다", async () => {
  const env = await paidEnv();
  const { nextChargeAt } = env.row();
  env.advance(10);
  await change(env);
  const card = env.row().billingKey;
  env.advance(20);
  await env.service.runDue();
  assert.deepEqual(env.charges, ["pro_order_0001"], "결제일 전에는 청구하지 않는다");
  env.advance(1);
  assert.equal(env.now().toISOString(), nextChargeAt);
  assert.equal((await env.service.runDue()).paid, 1);
  await env.service.runDue();
  assert.deepEqual(env.charges, ["pro_order_0001", "pro_order_0002"]);
  assert.equal(env.chargedWith.get("pro_order_0002"), card);
  assert.equal(env.row().currentPeriodEnd, "2027-02-28T03:00:00.000Z");
});

test("결제가 밀린 상태에서 바꾸면 정해진 다음 청구 때 새 카드로 청구하고 결제일을 지킨다", async () => {
  const env = await pastDueEnv();
  await change(env);
  await env.service.runDue();
  assert.equal(env.charges.length, 1, "바꾼 날 다시 청구하지 않는다");
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.chargedWith.get("pro_order_0002"), env.row().billingKey);
  assert.equal(env.row().nextChargeAt, "2027-01-30T03:00:00.000Z");
  assert.equal(env.row().failedCount, 0);
});

test("발급이 거절되거나 결과를 모르면 기존 카드를 그대로 쓴다", async () => {
  for (const [issue, expected] of [
    [rejected("INVALID_STOPPED_CARD"), { ok: false, reason: "card_rejected", code: "INVALID_STOPPED_CARD", message: "" }],
    ["lost", { ok: false, reason: "toss_unavailable" }],
  ] as const) {
    const env = await paidEnv();
    const before = env.row();
    const input = await begin(env);
    env.next.issue = issue;
    assert.deepEqual(await env.service.changeCard(USER, input), expected);
    assert.deepEqual(env.row(), before);
    assert.deepEqual(env.deleted, []);
    env.advance(31);
    assert.equal((await env.service.runDue()).paid, 1);
    assert.equal(env.chargedWith.get("pro_order_0002"), before.billingKey);
  }
});

test("저장에 실패하면 새 카드를 지우고 기존 카드를 쓰며, 저장되고 응답만 잃었으면 변경을 마친다", async () => {
  for (const committed of [false, true]) {
    const env = await paidEnv();
    const before = env.row();
    const input = await begin(env);
    const update = env.store.update;
    let next: string | null | undefined;
    env.store.update = async (userId, patch, guard) => {
      env.store.update = update;
      next = patch.billingKey;
      if (committed) await update(userId, patch, guard);
      throw new Error("db down");
    };
    const result = await env.service.changeCard(USER, input);
    assert.deepEqual(result, committed ? { ok: true } : { ok: false, reason: "store_error" });
    assert.equal(env.row().billingKey, committed ? next : before.billingKey);
    assert.deepEqual(env.deleted, [committed ? before.billingKey : next]);
  }
});

test("저장됐는지 확인하지 못하면 어느 카드도 지우지 않는다", async () => {
  const env = await paidEnv();
  const input = await begin(env);
  env.failOnce.add("update");
  const get = env.store.get;
  let reads = 0;
  env.store.get = async (userId) => {
    reads += 1;
    if (reads === 2) throw new Error("db down");
    return get(userId);
  };
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "store_error" });
  assert.deepEqual(env.deleted, []);
});

test("결제 결과를 확인하는 중에는 바꾸지 않고 발급도 하지 않는다", async () => {
  const env = await paidEnv();
  const input = await begin(env);
  env.advance(31);
  env.next.charge = "lost";
  await env.service.runDue();
  const before = env.row();
  assert.deepEqual(await env.service.prepareCardChange(USER), { ok: false, reason: "payment_in_progress" });
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "payment_in_progress" });
  assert.deepEqual(env.row(), before);
  assert.deepEqual(env.deleted, []);
});

test("카드를 발급하는 사이 청구가 시작되면 새 카드를 지우고, 그 청구는 기존 카드로 한 번만 끝난다", async () => {
  for (const charge of ["lost", undefined] as const) {
    const env = setup();
    await subscribe(env);
    const before = env.row().billingKey;
    const input = await begin(env);
    env.advance(TRIAL_DAYS);
    const issue = env.toss.issueBillingKey;
    let next = "";
    env.toss.issueBillingKey = async (...args) => {
      const issued = await issue(...args);
      if (issued.ok) next = issued.data.billingKey;
      env.next.charge = charge;
      await env.service.runDue();
      return issued;
    };
    assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "payment_in_progress" });
    assert.equal(env.row().billingKey, before);
    assert.deepEqual(env.deleted, [next]);
    await env.service.runDue();
    assert.deepEqual([...env.chargedWith], [["pro_order_0001", before]]);
    assert.equal(env.row().status, "active");
  }
});

test("청구 작업이 목록을 읽은 뒤 카드가 바뀌면 지운 카드로 청구하지 않고 다음 실행이 새 카드로 청구한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const due = env.store.due;
  env.store.due = async (...args) => {
    const rows = await due(...args);
    env.store.due = due;
    await change(env);
    return rows;
  };
  assert.equal((await env.service.runDue()).busy, 1);
  assert.deepEqual(env.charges, []);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual([...env.chargedWith.values()], [env.row().billingKey]);
  assert.equal(env.row().nextChargeAt, "2027-01-30T03:00:00.000Z");
});

test("그사이 해지하면 새 카드를 지우고 구독을 되살리지 않는다", async () => {
  // 카드 등록창을 열어 둔 동안 해지했다.
  const before = await paidEnv();
  const input = await begin(before);
  await before.service.cancel(USER);
  const canceled = before.row();
  assert.deepEqual(await before.service.changeCard(USER, input), { ok: false, reason: "not_subscribed" });
  assert.deepEqual(before.row(), canceled);
  assert.deepEqual(await before.service.prepareCardChange(USER), { ok: false, reason: "not_subscribed" });

  // 발급하는 동안 해지했다.
  const during = await paidEnv();
  const old = during.row().billingKey;
  const late = await begin(during);
  const issue = during.toss.issueBillingKey;
  let next = "";
  during.toss.issueBillingKey = async (...args) => {
    const issued = await issue(...args);
    if (issued.ok) next = issued.data.billingKey;
    await during.service.cancel(USER);
    return issued;
  };
  assert.deepEqual(await during.service.changeCard(USER, late), { ok: false, reason: "not_subscribed" });
  assert.equal(during.row().status, "canceled");
  assert.equal(during.row().billingKey, null);
  assert.deepEqual(during.deleted, [old, next]);
});

test("해지하는 사이 카드가 바뀌면 새 카드까지 지운다", async () => {
  const env = await paidEnv();
  const get = env.store.get;
  env.store.get = async (userId) => {
    const row = await get(userId);
    env.store.get = get;
    await change(env);
    return row;
  };
  const old = env.row().billingKey;
  assert.ok((await env.service.cancel(USER)).ok);
  assert.equal(env.row().status, "canceled");
  assert.equal(env.deleted.length, 2);
  assert.equal(env.deleted[0], old);
});

test("토스가 같은 빌링키를 돌려주면 지우지 않고 그대로 쓴다", async () => {
  const env = await paidEnv();
  const before = env.row();
  const input = await begin(env);
  env.next.issue = { ok: true, data: { billingKey: before.billingKey!, customerKey: input.customerKey, card: null } };
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: true });
  assert.deepEqual(env.row(), before);
  assert.deepEqual(env.deleted, []);
});

test("다른 사람의 고객 키로는 발급하지 않고 두 사람의 카드를 모두 그대로 둔다", async () => {
  const env = await paidEnv();
  env.rows.set("user-2", { ...env.row(), userId: "user-2", customerKey: "customer-key-2222-2222-2222", billingKey: "billing-key-other" });
  const before = [env.row(), env.rows.get("user-2")];
  const input = await begin(env);
  env.toss.issueBillingKey = async () => assert.fail("발급하면 안 된다");
  assert.deepEqual(await env.service.changeCard("user-2", input), { ok: false, reason: "customer_mismatch" });
  assert.deepEqual(await env.service.changeCard("user-3", input), { ok: false, reason: "customer_mismatch" });
  assert.deepEqual([env.row(), env.rows.get("user-2")], before);
});

test("같은 주소를 두 번 열어도 한 번만 바뀌고 새 카드를 지우지 않는다", async () => {
  // 차례로
  const env = await paidEnv();
  const old = env.row().billingKey;
  const input = await begin(env);
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: true });
  const after = env.row();
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "already_changed" });
  assert.deepEqual(env.row(), after);
  assert.deepEqual(env.deleted, [old]);
  // 그 뒤 다른 카드로 또 바꾼 다음 옛 주소를 열어도 되돌아가지 않는다.
  await change(env);
  const latest = env.row();
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "already_changed" });
  assert.deepEqual(env.row(), latest);

  // 동시에
  const both = await paidEnv();
  const previous = both.row().billingKey;
  const same = await begin(both);
  const results = await Promise.all([both.service.changeCard(USER, same), both.service.changeCard(USER, same)]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.notEqual(both.row().billingKey, previous);
  assert.ok(!both.deleted.includes(both.row().billingKey!), "저장한 카드는 남는다");
  both.advance(31);
  assert.equal((await both.service.runDue()).paid, 1);
});

test("실패해서 지운 카드는 같은 주소를 다시 열어도 저장되지 않는다", async () => {
  const env = await paidEnv();
  const before = env.row();
  const input = await begin(env);
  env.failOnce.add("update");
  assert.deepEqual(await env.service.changeCard(USER, input), { ok: false, reason: "store_error" });
  const again = await env.service.changeCard(USER, input);
  assert.equal(!again.ok && again.reason, "card_rejected");
  assert.deepEqual(env.row(), before);
  env.advance(31);
  assert.equal((await env.service.runDue()).paid, 1);
});

test("카드 변경의 발급은 부를 때마다 멱등키가 다르고, 가입은 같은 authKey 에 같은 멱등키를 쓴다", async () => {
  const keys: Array<string | null> = [];
  const toss = createTossClient({
    secretKey: "test_sk_example",
    fetch: async (_url, init) => {
      keys.push(new Headers(init?.headers).get("idempotency-key"));
      return Response.json({ billingKey: "k", customerKey: "c" });
    },
  });
  for (const options of [undefined, undefined, { once: true }, { once: true }]) await toss.issueBillingKey("auth", "customer", options);
  assert.equal(keys[0], keys[1]);
  assert.equal(new Set(keys).size, 3);
});

// ── 라우트 ──────────────────────────────────────────────────────

const ORIGIN = "https://preview.dayflow.invalid";
const RETURN = `${ORIGIN}/dashboard/settings?tab=account`;

function routes(env: Env, userId: string | null = USER) {
  const deps = {
    getService: () => env.service,
    loadAccount: async () => (userId ? { userId, email: "local@example.invalid" } : null),
  };
  const prepare = createCardPrepareHandler(deps);
  const confirm = createCardConfirmHandler(deps);
  return {
    prepare: (headers: Record<string, string> = { origin: ORIGIN }) =>
      prepare(new Request(`${ORIGIN}/api/billing/card/prepare`, { method: "POST", headers })),
    confirm: async (url: string) => {
      const res = await confirm(new Request(url));
      assert.equal(res.status, 303);
      return res.headers.get("location");
    },
  };
}

/** 토스가 successUrl 에 붙여 돌려보내는 주소. */
function tossReturn(successUrl: string, customerKey: string, authKey = newAuthKey()) {
  const url = new URL(successUrl);
  url.searchParams.set("customerKey", customerKey);
  url.searchParams.set("authKey", authKey);
  return url.href;
}

test("라우트: 요청한 주소로 돌아와 카드를 바꾸고, 다시 열어도 바뀐 것으로 안내한다", async () => {
  const env = await paidEnv();
  const { prepare, confirm } = routes(env);
  const res = await prepare();
  assert.equal(res.status, 200);
  const body = await res.json() as Record<string, string>;
  assert.equal(new URL(body.successUrl).origin, ORIGIN);
  assert.equal(new URL(body.successUrl).pathname, "/api/billing/card/confirm");
  assert.equal(body.failUrl, `${RETURN}&card=failed`);
  assert.ok(!JSON.stringify(body).includes(env.row().billingKey!), "빌링키를 보내지 않는다");

  const url = tossReturn(body.successUrl, body.customerKey);
  const before = env.row();
  assert.equal(await confirm(url), `${RETURN}&card=changed`);
  const after = env.row();
  assert.deepEqual(rest(after), rest(before));
  assert.equal(await confirm(url), `${RETURN}&card=changed`);
  assert.deepEqual(env.row(), after);
});

test("라우트: 다른 사이트·비로그인·바꿀 수 없는 상태를 거절한다", async () => {
  const env = await paidEnv();
  assert.equal((await routes(env).prepare({ origin: "https://evil.invalid" })).status, 403);
  assert.equal((await routes(env, null).prepare()).status, 401);
  assert.equal((await routes(env, "user-2").prepare()).status, 409);
  const { prepare, confirm } = routes(env);
  const body = await (await prepare()).json() as Record<string, string>;
  const url = tossReturn(body.successUrl, body.customerKey);
  assert.equal(await routes(env, null).confirm(url), `${ORIGIN}/login?next=${encodeURIComponent("/dashboard/settings?tab=account")}`);
  assert.equal(await routes(env, "user-2").confirm(url), `${RETURN}&card=failed&code=CUSTOMER_MISMATCH`);
  assert.equal(await confirm(body.successUrl), `${RETURN}&card=failed&code=INVALID_REQUEST`);
  env.next.issue = rejected("INVALID_CARD_EXPIRATION");
  assert.equal(await confirm(url), `${RETURN}&card=failed&code=INVALID_CARD_EXPIRATION`);

  await env.service.cancel(USER);
  const res = await prepare();
  assert.equal(res.status, 409);
  assert.deepEqual(await res.json(), { error: "not_subscribed" });
  assert.equal(await confirm(url), `${RETURN}&card=failed&code=NOT_SUBSCRIBED`);

  const off = { getService: () => null, loadAccount: async () => null };
  assert.equal((await createCardPrepareHandler(off)(new Request(ORIGIN, { method: "POST" }))).status, 501);
  assert.equal((await createCardConfirmHandler(off)(new Request(url))).headers.get("location"), `${RETURN}&card=failed&code=NOT_CONFIGURED`);
});

test("라우트: 카드 변경 주소로 가입하거나, 가입 확인으로 카드를 바꿀 수 없다", async () => {
  const env = setup();
  await env.service.prepare({ userId: USER, tier: "free" }, "month");
  const { customerKey } = env.row();
  const location = await routes(env).confirm(tossReturn(`${ORIGIN}/api/billing/card/confirm?ticket=x`, customerKey));
  assert.equal(location, `${RETURN}&card=failed&code=NOT_SUBSCRIBED`);
  assert.equal(env.row().status, "none");
  assert.equal(env.row().trialUsed, false);

  await subscribe(env);
  const before = env.row();
  assert.deepEqual(
    await env.service.confirm({ userId: USER, tier: "pro" }, { authKey: newAuthKey(), customerKey, billing: "year", ticket: null }),
    { ok: false, reason: "already_subscribed" },
  );
  assert.deepEqual(env.row(), before);
  assert.equal(env.profile.tier, "pro");
});
