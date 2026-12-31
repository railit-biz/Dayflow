// 결제 상황 테스트. billing.test.ts 는 토스 클라이언트를 통째로 바꿔 서비스 로직을 보고,
// 여기서는 실제 createTossClient 에 가짜 토스 서버(fetch)를 붙여 HTTP 응답부터 구독 반영까지 함께 본다.
// 오류 코드와 상태 코드는 토스 문서의 "카드 자동결제 승인"·"카드 자동결제 빌링키 발급 요청" 표를 따른다.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test, { type TestContext } from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import type { PlanTier } from "@/data/plan/types";
import { isRenewing, type BillingSubscription } from "@/lib/billing/cycle";
import { createBillingService, type BillingStore } from "@/lib/billing/service";
import { createTossClient } from "@/lib/billing/toss";
import { GET as cron } from "../../app/api/cron/billing/route";

const DAY = 86_400_000;
const USER = "user-1";
const CUSTOMER = "customer-key-0000-0000-0000";
const account = { userId: USER, email: "local@example.invalid", tier: "free" as PlanTier };

type Payment = { status: string; code?: string };

function memoryStore() {
  const rows = new Map<string, BillingSubscription>();
  let version = 0;
  const payments = new Map<string, Payment>();
  const store: BillingStore = {
    async get(userId) {
      const row = rows.get(userId);
      return row ? { ...row } : null;
    },
    async create(userId, customerKey) {
      const row = rows.get(userId) ?? {
        userId, customerKey, billing: null, status: "none", billingKey: null, cardLabel: null, trialUsed: false,
        currentPeriodEnd: null, nextChargeAt: null, failedCount: 0, pendingOrderId: null, planOffAt: null, cancelRequestedAt: null, updatedAt: "v0",
      };
      rows.set(userId, row);
      return { ...row };
    },
    async update(userId, patch, guard = {}) {
      const row = rows.get(userId);
      if (!row) return false;
      const same = Object.entries(guard).every(([field, value]) =>
        value === undefined || row[field as keyof BillingSubscription] === value);
      if (same) rows.set(userId, { ...row, ...patch, updatedAt: `v${++version}` });
      return same;
    },
    async due(now) {
      return [...rows.values()]
        .filter((row) => row.billingKey &&
          (row.pendingOrderId || (isRenewing(row.status) && row.nextChargeAt && new Date(row.nextChargeAt) <= now)))
        .map((row) => ({ ...row }));
    },
    async ending(now) {
      return [...rows.values()]
        .filter((row) => row.planOffAt || (row.status === "canceled" && row.currentPeriodEnd && new Date(row.currentPeriodEnd) <= now))
        .map((row) => ({ ...row }));
    },
    async logPayment({ orderId }) {
      if (!payments.has(orderId)) payments.set(orderId, { status: "pending" });
    },
    async finishPayment(orderId, result) {
      payments.set(orderId, result.status === "failed" ? { status: "failed", code: result.code } : { status: "done" });
    },
    async email() {
      return undefined;
    },
    // 환불은 billing-refund.test.ts 와 billing-refund-sweep.test.ts 에서 따로 확인한다.
    async lastPaid() {
      return null;
    },
    async unappliedRefunds() {
      return [];
    },
    async payment() {
      return null;
    },
    // 유예가 지난 구독은 billing-grace.test.ts 에서 따로 확인한다.
    async firstAttemptAt() {
      return null;
    },
    async recordRefunds() {
      throw new Error("not used");
    },
    async markRefundApplied() {
      throw new Error("not used");
    },
  };
  return { store, rows, payments };
}

type Reply = { status: number; body: unknown };
type Handler = (order: { orderId: string; amount: number }) => Reply | Promise<Reply>;

const reject = (status: number, code: string): Reply => ({ status, body: { code, message: code } });
const LIMIT_EXCEEDED = reject(403, "REJECT_CARD_PAYMENT");
const STOPPED_CARD = reject(400, "INVALID_STOPPED_CARD");

/**
 * 가짜 토스 서버. 같은 멱등키로 다시 요청하면 처음 응답을 그대로 돌려주고,
 * 승인된 주문은 approved 에 한 번씩만 쌓인다(실제로 돈이 빠져나간 횟수).
 * 승인된 결제는 결제 키와 주문번호로 조회된다.
 */
function fakeToss() {
  const approved: string[] = [];
  const payments: Array<{ paymentKey: string; orderId: string; status: string; totalAmount: number; approvedAt: string }> = [];
  const chargeKeys: string[] = [];
  const deleted: string[] = [];
  const replayed = new Map<string, Reply>();
  const charges: Handler[] = [];
  const state: { issue?: Reply; lookup?: () => Promise<Response>; remove?: () => Promise<Response>; authFailure?: Reply } = {};
  let issued = 0;

  const approve: Handler = ({ orderId, amount }) => {
    const payment = { paymentKey: `pay_${orderId}`, orderId, status: "DONE", totalAmount: amount, approvedAt: "2026-12-26T12:00:00+09:00" };
    approved.push(orderId);
    payments.push(payment);
    return { status: 200, body: payment };
  };
  const lookup = (pathname: string): Reply => {
    const id = decodeURIComponent(pathname.split("/").at(-1)!);
    const field = pathname.startsWith("/v1/payments/orders/") ? "orderId" : "paymentKey";
    const payment = payments.find((entry) => entry[field] === id);
    return payment ? { status: 200, body: payment } : reject(404, "NOT_FOUND_PAYMENT");
  };
  const send = ({ status, body }: Reply) => Response.json(body, { status });

  const fetch: typeof globalThis.fetch = async (input, init) => {
    const { pathname } = new URL(String(input));
    // 키 검사는 멱등키보다 먼저다. 요청이 처리되지 않으므로 멱등키에도 남지 않는다.
    if (state.authFailure) return send(state.authFailure);
    if (init?.method === "GET") return state.lookup ? state.lookup() : send(lookup(pathname));
    if (init?.method === "DELETE") {
      deleted.push(decodeURIComponent(pathname.split("/").at(-1)!));
      return state.remove ? state.remove() : new Response(null, { status: 200 });
    }
    const key = new Headers(init?.headers).get("idempotency-key");
    assert.ok(key, "POST 요청에는 멱등키가 있어야 한다");
    const body = JSON.parse(String(init?.body)) as { customerKey: string; orderId: string; amount: number };
    const isCharge = !pathname.endsWith("/authorizations/issue");
    if (isCharge) chargeKeys.push(key);
    let reply = replayed.get(key);
    if (!reply) {
      reply = isCharge
        ? await (charges.shift() ?? approve)(body)
        : state.issue ?? { status: 200, body: { billingKey: `billing-key-${++issued}`, customerKey: body.customerKey, card: null } };
      replayed.set(key, reply);
    }
    return send(reply);
  };
  return {
    fetch, approve, approved, chargeKeys, deleted, state,
    next: (...handlers: Handler[]) => charges.push(...handlers),
    /** 멱등키에 저장된 응답이 없는 상황(만료, 아직 처리 중)을 만든다. */
    forget: (key: string) => replayed.delete(key),
  };
}

/** 토스는 승인했지만 응답이 오는 길에 끊긴다. */
function loseResponse(toss: ReturnType<typeof fakeToss>): typeof globalThis.fetch {
  let lost = false;
  return async (input, init) => {
    const res = await toss.fetch(input, init);
    if (lost || !String(input).includes("/v1/billing/billing-key")) return res;
    lost = true;
    throw new TypeError("fetch failed");
  };
}

function setup(options: { wrap?: (toss: ReturnType<typeof fakeToss>) => typeof globalThis.fetch } = {}) {
  const memory = memoryStore();
  const toss = fakeToss();
  const plan: { tier: PlanTier; fail: boolean } = { tier: "free", fail: false };
  let clock = new Date("2026-12-23T03:00:00Z");
  let orders = 0;
  const service = createBillingService({
    store: memory.store,
    toss: createTossClient({ secretKey: "test_sk_example", fetch: options.wrap?.(toss) ?? toss.fetch }),
    setPlan: async (_userId, tier) => {
      if (plan.fail) return false;
      plan.tier = tier;
      return true;
    },
    now: () => clock,
    newOrderId: () => `pro_order_${String(++orders).padStart(4, "0")}`,
    newCustomerKey: () => CUSTOMER,
  });
  return {
    ...memory, toss, plan, service,
    row: () => memory.rows.get(USER)!,
    advance: (days: number) => { clock = new Date(clock.getTime() + days * DAY); },
    register: async (authKey = "auth-key") => {
      const prepared = await service.prepare(account, "month");
      return service.confirm(account, { authKey, customerKey: CUSTOMER, billing: "month", ticket: prepared.ok ? prepared.ticket : null });
    },
  };
}

/** 체험이 끝나 오늘 첫 청구를 해야 하는 구독. */
async function dueToday(options?: Parameters<typeof setup>[0]) {
  const env = setup(options);
  assert.deepEqual(await env.register(), { ok: true, status: "trialing" });
  env.advance(TRIAL_DAYS);
  return env;
}

/** 체험을 이미 써서 카드를 등록하면 바로 청구하는 계정. */
function trialUsed(options?: Parameters<typeof setup>[0]) {
  const env = setup(options);
  env.rows.set(USER, {
    userId: USER, customerKey: CUSTOMER, billing: "month", status: "expired", billingKey: null, cardLabel: null, trialUsed: true,
    currentPeriodEnd: "2026-11-20T03:00:00.000Z", nextChargeAt: null, failedCount: 0, pendingOrderId: null, planOffAt: null, cancelRequestedAt: null, updatedAt: "v0",
  });
  return env;
}

// ── 한도 초과 · 정지된 카드 ─────────────────────────────────────

for (const [name, reply, code] of [
  ["한도 초과", LIMIT_EXCEEDED, "REJECT_CARD_PAYMENT"],
  ["정지된 카드", STOPPED_CARD, "INVALID_STOPPED_CARD"],
] as const) {
  test(`정기 청구: ${name} 응답이면 사유를 남기고 Pro 를 유지한 채 다음 날 새 주문으로 다시 청구한다`, async () => {
    const env = await dueToday();
    env.toss.next(() => reply);
    assert.equal((await env.service.runDue()).failed, 1);
    assert.equal(env.row().status, "past_due");
    assert.equal(env.row().failedCount, 1);
    assert.equal(env.row().pendingOrderId, null);
    assert.deepEqual(env.payments.get("pro_order_0001"), { status: "failed", code });
    assert.equal(env.plan.tier, "pro");
    // 같은 날 다시 실행해도 카드를 또 긁지 않는다.
    await env.service.runDue();
    assert.equal(env.toss.chargeKeys.length, 1);

    env.advance(1);
    assert.equal((await env.service.runDue()).paid, 1);
    assert.deepEqual(env.toss.chargeKeys, ["pro_order_0001", "pro_order_0002"]);
    assert.deepEqual(env.toss.approved, ["pro_order_0002"]);
  });

  test(`재가입 즉시 청구: ${name} 응답이면 사유를 돌려주고 Pro 를 열지 않으며 카드를 지운다`, async () => {
    const env = trialUsed();
    env.toss.next(() => reply);
    assert.deepEqual(await env.register(), { ok: false, reason: "charge_failed", code, message: code });
    assert.equal(env.row().status, "expired");
    assert.equal(env.row().billingKey, null);
    assert.equal(env.plan.tier, "free");
    assert.deepEqual(env.toss.deleted, ["billing-key-1"]);
    env.advance(1);
    await env.service.runDue();
    assert.equal(env.toss.chargeKeys.length, 1);
  });
}

test("카드 등록 단계에서 정지된 카드면 청구를 시도하지 않고 체험도 쓰지 않은 것으로 둔다", async () => {
  const env = setup();
  env.toss.state.issue = STOPPED_CARD;
  assert.deepEqual(await env.register(), {
    ok: false, reason: "card_rejected", code: "INVALID_STOPPED_CARD", message: "INVALID_STOPPED_CARD",
  });
  assert.equal(env.row().trialUsed, false);
  assert.equal(env.plan.tier, "free");
  assert.equal(env.toss.chargeKeys.length, 0);
});

for (const [name, body] of [["빈 본문", ""], ["끊긴 본문", '{"billingKey":'], ["빌링키 없는 본문", "{}"]] as const) {
  test(`카드 등록 응답이 200 인데 ${name}이면 등록하지 않고 다시 시도할 수 있게 둔다`, async () => {
    const env = setup({ wrap: () => async () => new Response(body, { status: 200 }) });
    assert.deepEqual(await env.register(), { ok: false, reason: "toss_unavailable" });
    assert.equal(env.row().status, "none");
    assert.equal(env.row().trialUsed, false);
    assert.equal(env.plan.tier, "free");
  });
}

// ── 시간 초과 ───────────────────────────────────────────────────

/**
 * 실제 HTTP 서버와 실제 fetch 로 연결하고, 응답을 끝내지 않아 AbortSignal.timeout 이 끊게 한다.
 * 기다리는 시간만 줄이고, 서비스가 원래 요청한 제한 시간은 asked 에 남긴다.
 */
async function slowServer(t: TestContext, mode: "헤더 전" | "본문 도중") {
  const received: string[] = [];
  const asked: number[] = [];
  const server = createServer((req, res) => {
    received.push(String(req.headers["idempotency-key"]));
    req.resume();
    if (mode === "본문 도중") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.write('{"paymentKey":"pay_cut",');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, "timeout", (ms: number) => {
    asked.push(ms);
    return timeout(300);
  });
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const slowFetch: typeof globalThis.fetch = (input, init) => globalThis.fetch(origin + new URL(String(input)).pathname, init);
  return { slowFetch, received, asked };
}

for (const mode of ["헤더 전", "본문 도중"] as const) {
  test(`정기 청구 시간 초과(${mode}): 결과를 모르는 것으로 두고 같은 주문으로 다시 확인한다`, async (t) => {
    const slow = await slowServer(t, mode);
    let hang = false;
    const env = await dueToday({
      wrap: (toss) => async (input, init) => {
        if (!hang) return toss.fetch(input, init);
        await toss.fetch(input, init); // 토스는 승인을 끝냈지만 우리는 응답을 받지 못한다.
        return slow.slowFetch(input, init);
      },
    });
    hang = true;
    slow.asked.length = 0;
    assert.equal((await env.service.runDue()).unknown, 1);
    assert.deepEqual(slow.received, ["pro_order_0001"]);
    assert.ok(slow.asked.every((ms) => ms < 60_000), "함수 실행 시간(60초) 안에 끊어야 한다");
    assert.equal(env.row().pendingOrderId, "pro_order_0001");
    assert.equal(env.row().failedCount, 0);
    assert.equal(env.payments.get("pro_order_0001")!.status, "pending");
    assert.equal(env.plan.tier, "pro");

    hang = false;
    env.advance(1);
    assert.equal((await env.service.runDue()).paid, 1);
    assert.deepEqual(env.toss.approved, ["pro_order_0001"], "돈은 한 번만 빠져나간다");
    assert.equal(env.row().pendingOrderId, null);
  });
}

test("카드 등록 시간 초과: Pro 를 열지 않고 다시 시도할 수 있게 둔다", async (t) => {
  const slow = await slowServer(t, "헤더 전");
  const env = setup({ wrap: () => slow.slowFetch });
  assert.deepEqual(await env.register(), { ok: false, reason: "toss_unavailable" });
  assert.equal(env.row().status, "none");
  assert.equal(env.row().trialUsed, false);
  assert.equal(env.plan.tier, "free");
});

test("시간 초과는 실패 횟수에 넣지 않아 만료를 앞당기지 않는다", async () => {
  const env = await dueToday();
  env.toss.next(() => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED);
  await env.service.runDue();
  env.advance(1);
  await env.service.runDue();
  assert.equal(env.row().failedCount, 2);
  env.advance(1);
  env.toss.next(() => { throw new DOMException("The operation was aborted due to timeout", "TimeoutError"); });
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().failedCount, 2);
  assert.equal(env.row().status, "past_due");
  assert.equal(env.plan.tier, "pro");
});

// ── 중복 청구 ───────────────────────────────────────────────────

test("응답을 잃은 재가입 청구는 다시 등록해도 새로 청구하지 않고, 청구 작업이 같은 주문으로 확인한다", async () => {
  const env = trialUsed({ wrap: loseResponse });
  assert.deepEqual(await env.register(), { ok: false, reason: "pending" });
  assert.equal(env.plan.tier, "free");
  assert.deepEqual(await env.register("auth-key-2"), { ok: false, reason: "pending" });
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.chargeKeys, ["pro_order_0001", "pro_order_0001"]);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  assert.equal(env.plan.tier, "pro");
});

test("응답을 잃은 재가입 청구가 거절로 확인되면 Pro 를 열지 않고 카드를 지운 뒤 더 청구하지 않는다", async () => {
  const env = trialUsed({ wrap: loseResponse });
  env.toss.next(() => LIMIT_EXCEEDED);
  assert.deepEqual(await env.register(), { ok: false, reason: "pending" });
  assert.equal((await env.service.runDue()).failed, 1);
  assert.equal(env.row().status, "expired");
  assert.equal(env.row().billingKey, null);
  assert.equal(env.plan.tier, "free");
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual(env.toss.approved, []);
  assert.equal(env.toss.chargeKeys.length, 2);
});

test("결과를 모르는 주문을 두 실행이 동시에 확인해도 돈은 한 번만 빠지고 한 번만 반영한다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1);
  env.advance(1);
  const [first, second] = await Promise.all([env.service.runDue(), env.service.runDue()]);
  assert.equal(first.paid + second.paid, 1);
  assert.deepEqual([...new Set(env.toss.chargeKeys)], ["pro_order_0001"]);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  assert.equal(env.row().nextChargeAt, "2027-01-26T03:00:00.000Z");
});

test("승인 뒤 저장에 실패해도 다음 실행이 같은 주문으로 반영하고 다시 청구하지 않는다", async () => {
  const env = await dueToday();
  const update = env.store.update;
  env.store.update = async (userId, patch, guard) => {
    if (patch.status === "active") throw new Error("db down");
    return update(userId, patch, guard);
  };
  assert.equal((await env.service.runDue()).errors, 1);
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  env.store.update = update;
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  assert.equal(env.row().status, "active");
});

test("이미 승인된 주문이라는 응답이면 조회해서 반영하고 새로 청구하지 않는다", async () => {
  const env = await dueToday();
  env.toss.next(() => reject(400, "DUPLICATED_ORDER_ID"));
  env.toss.state.lookup = async () => Response.json({
    paymentKey: "pay_before", orderId: "pro_order_0001", status: "DONE", totalAmount: 3900, approvedAt: "2026-12-26T12:00:00+09:00",
  });
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().status, "active");
  assert.equal(env.toss.chargeKeys.length, 1);
});

// ── 3회 실패 만료 ───────────────────────────────────────────────

test("세 번 연달아 실패하면 Pro 와 카드를 지우고, 토스 카드 삭제가 실패해도 그 뒤로 청구하지 않는다", async () => {
  const env = await dueToday();
  env.toss.state.remove = async () => { throw new TypeError("fetch failed"); };
  env.toss.next(() => LIMIT_EXCEEDED, () => STOPPED_CARD, () => LIMIT_EXCEEDED);
  for (const expected of ["past_due", "past_due", "expired"]) {
    await env.service.runDue();
    assert.equal(env.row().status, expected);
    assert.equal(env.plan.tier, expected === "expired" ? "free" : "pro");
    env.advance(1);
  }
  assert.deepEqual(env.toss.deleted, ["billing-key-1"]);
  assert.equal(env.row().billingKey, null);
  assert.equal(env.row().nextChargeAt, null);
  for (let day = 0; day < 40; day += 1) {
    await env.service.runDue();
    env.advance(1);
  }
  assert.equal(env.toss.chargeKeys.length, 3);
  assert.deepEqual(env.toss.approved, []);
  // 만료된 뒤 상태를 조회해도 Pro 가 되살아나지 않는다.
  await env.service.status(account);
  assert.equal(env.plan.tier, "free");
});

test("두 번 실패한 뒤 성공하면 횟수를 0 으로 되돌려 다음 달에 다시 세 번까지 기다린다", async () => {
  const env = await dueToday();
  env.toss.next(() => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED);
  await env.service.runDue();
  env.advance(1);
  await env.service.runDue();
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.row().failedCount, 0);
  assert.equal(env.row().status, "active");
  assert.equal(env.row().nextChargeAt, "2027-01-26T03:00:00.000Z", "늦게 결제돼도 원래 결제일을 지킨다");

  env.advance(30);
  env.toss.next(() => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED);
  for (const expected of ["past_due", "past_due", "expired"]) {
    await env.service.runDue();
    assert.equal(env.row().status, expected);
    env.advance(1);
  }
});

// ── cron 인증 ───────────────────────────────────────────────────

function cronEnv(t: TestContext, values: { toss?: string; secret?: string }) {
  const env = {
    TOSS_SECRET_KEY: values.toss, CRON_SECRET: values.secret,
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "local-service-role",
  };
  const before = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const apply = (next: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  apply(env);
  t.after(() => apply(before));
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    requests.push(new URL(input instanceof Request ? input.url : String(input)).pathname);
    return Response.json([]);
  });
  return requests;
}
const callCron = (authorization?: string) =>
  cron(new Request("https://dayflow.invalid/api/cron/billing", { headers: authorization === undefined ? {} : { authorization } }));

test("cron: CRON_SECRET 이 없으면 어떤 헤더로도 실행하지 않는다", async (t) => {
  for (const secret of [undefined, ""]) {
    await t.test(secret === undefined ? "없음" : "빈 값", async (t) => {
      const requests = cronEnv(t, { toss: "test_sk_example", secret });
      for (const header of [undefined, "Bearer ", "Bearer undefined"]) assert.equal((await callCron(header)).status, 503);
      assert.deepEqual(requests, []);
    });
  }
});

test("cron: 비밀값이 없거나 틀리면 401 이고 DB·토스를 부르지 않는다", async (t) => {
  const requests = cronEnv(t, { toss: "test_sk_example", secret: "cron-secret-value" });
  for (const header of [
    undefined, "", "Bearer", "Bearer ", "cron-secret-value", "Basic cron-secret-value",
    "Bearer cron-secret-valuE", "Bearer cron-secret-valu", "Bearer cron-secret-value-more",
  ]) {
    const res = await callCron(header);
    assert.equal(res.status, 401, String(header));
    assert.deepEqual(await res.json(), { error: "unauthorized" });
  }
  assert.deepEqual(requests, []);
});

test("cron: 비밀값이 맞으면 청구 작업을 실행하고, 결제를 켜지 않은 배포는 건너뛴다", async (t) => {
  await t.test("실행", async (t) => {
    const requests = cronEnv(t, { toss: "test_sk_example", secret: "cron-secret-value" });
    const res = await callCron("Bearer cron-secret-value");
    assert.equal(res.status, 200);
    const counts = (await res.json()) as Record<string, unknown>;
    assert.equal(counts.paid, 0);
    assert.equal(counts.errors, 0);
    assert.ok(requests.includes("/rest/v1/billing_subscriptions"));
  });
  await t.test("건너뜀", async (t) => {
    const requests = cronEnv(t, { secret: "cron-secret-value" });
    assert.deepEqual(await (await callCron()).json(), { skipped: "not_configured" });
    assert.deepEqual(requests, []);
  });
});

// ── 결과를 모르는 주문 ──────────────────────────────────────────
// 확실한 답을 받을 때까지 새 주문으로 청구하지 않는다.

test("결과를 모르는 주문을 다시 물을 때 토스 키 오류(401)가 나도 그 주문을 버리지 않는다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1); // 승인됐지만 응답을 잃었다.
  env.advance(1);
  env.toss.state.authFailure = reject(401, "UNAUTHORIZED_KEY");
  assert.equal((await env.service.runDue()).halted, true, "키가 틀리면 나머지도 실패하므로 멈춘다");
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  assert.equal(env.payments.get("pro_order_0001")!.status, "pending");
  env.toss.state.authFailure = undefined;
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
});

test("이미 승인된 주문의 조회 응답이 도중에 끊기면 거절로 보지 않는다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1);
  // 멱등키가 만료된 뒤처럼, 다시 요청하면 이미 승인된 주문이라고 답한다.
  env.advance(1);
  env.toss.state.lookup = async () => new Response('{"paymentKey":', { status: 200 });
  env.toss.forget("pro_order_0001");
  env.toss.next(() => reject(400, "DUPLICATED_ORDER_ID"));
  await env.service.runDue();
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
});

test("결과를 모르는 주문을 다시 물을 때 일시적인 거절이 와도 그 주문을 버리지 않는다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1);
  env.toss.state.authFailure = reject(403, "FORBIDDEN_CONSECUTIVE_REQUEST");
  assert.equal((await env.service.runDue()).unknown, 1);
  env.toss.state.authFailure = undefined;
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
});

for (const [name, reply] of [
  ["키 오류(401)", reject(401, "UNAUTHORIZED_KEY")],
  ["권한 오류(403)", reject(403, "FORBIDDEN_REQUEST")],
  ["다른 이유의 404", reject(404, "NOT_FOUND_MERCHANT")],
  ["아직 끝나지 않은 결제", { status: 200, body: { paymentKey: "pay_1", orderId: "pro_order_0001", status: "IN_PROGRESS", totalAmount: 3900, approvedAt: null } }],
] as const) {
  test(`이미 승인된 주문의 조회가 ${name}이면 거절로 보지 않고, 조회가 되면 그 주문을 반영한다`, async () => {
    const env = await dueToday({ wrap: loseResponse });
    assert.equal((await env.service.runDue()).unknown, 1);
    env.advance(1);
    env.toss.forget("pro_order_0001");
    env.toss.next(() => reject(400, "DUPLICATED_ORDER_ID"));
    env.toss.state.lookup = async () => Response.json(reply.body, { status: reply.status });
    assert.equal((await env.service.runDue()).unknown, 1);
    assert.equal(env.row().pendingOrderId, "pro_order_0001");
    assert.equal(env.row().failedCount, 0);
    env.toss.state.lookup = undefined;
    assert.equal((await env.service.runDue()).paid, 1);
    assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  });
}

test("멱등키가 만료된 뒤 다시 물어 카드 거절이 와도, 처음 요청이 승인돼 있으면 결제로 반영한다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1);
  env.advance(16);
  env.toss.forget("pro_order_0001");
  env.toss.next(() => STOPPED_CARD);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  assert.equal(env.row().failedCount, 0);
});

test("승인에 실패한 결제로 조회되면 거절로 확정하고 다음 날 새 주문으로 청구한다", async () => {
  const env = await dueToday();
  env.toss.next(() => { throw new TypeError("fetch failed"); }, () => LIMIT_EXCEEDED);
  assert.equal((await env.service.runDue()).unknown, 1);
  env.toss.state.lookup = async () => Response.json({ paymentKey: "pay_1", orderId: "pro_order_0001", status: "ABORTED", totalAmount: 3900, approvedAt: null });
  assert.equal((await env.service.runDue()).failed, 1);
  assert.deepEqual(env.payments.get("pro_order_0001"), { status: "failed", code: "REJECT_CARD_PAYMENT" });
  env.toss.state.lookup = undefined;
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.approved, ["pro_order_0002"]);
});

test("처음 보낸 청구에 처리 중(DUPLICATED_REQUEST)이라고 답해도 새 주문으로 청구하지 않는다", async () => {
  const env = await dueToday();
  env.toss.next((order) => {
    env.toss.approve(order);
    return reject(400, "DUPLICATED_REQUEST");
  });
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  // 같은 응답이 되풀이돼도 조회로 승인을 확인한다.
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
});

test("결과를 모르는 주문을 토스가 찾지 못해도, 거절 응답이 아니면 새 주문으로 청구하지 않는다", async () => {
  const env = await dueToday();
  const processing = () => reject(400, "ALREADY_PROCESSING_REQUEST");
  env.toss.next(processing);
  for (let day = 0; day < 3; day += 1) {
    assert.equal((await env.service.runDue()).unknown, 1);
    env.advance(1);
  }
  assert.deepEqual([...new Set(env.toss.chargeKeys)], ["pro_order_0001"]);
  assert.equal(env.row().failedCount, 0);
});

test("같은 주문이 처리 중이라는 응답(ALREADY_PROCESSING_REQUEST)이면 선점을 풀지 않는다", async () => {
  const env = await dueToday({ wrap: loseResponse });
  assert.equal((await env.service.runDue()).unknown, 1);
  env.toss.forget("pro_order_0001");
  env.toss.next(() => reject(400, "ALREADY_PROCESSING_REQUEST"));
  await env.service.runDue();
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
});

// ── 겹친 카드 등록 ──────────────────────────────────────────────

test("등록 완료 주소가 겹쳐 열려도 방금 등록한 카드를 지우지 않는다", async () => {
  const env = setup();
  await env.service.prepare(account, "month");
  const input = { authKey: "auth-key", customerKey: CUSTOMER, billing: "month" as const, ticket: null };
  const results = await Promise.all([env.service.confirm(account, input), env.service.confirm(account, input)]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.deepEqual(results.find((result) => !result.ok), { ok: false, reason: "already_subscribed" });
  assert.equal(env.row().billingKey, "billing-key-1");
  assert.deepEqual(env.toss.deleted, []);
});

test("재가입 등록 주소가 겹쳐 열려도 카드를 지우지 않고 한 번만 청구한다", async () => {
  const env = trialUsed();
  const prepared = await env.service.prepare(account, "month");
  assert.ok(prepared.ok);
  const input = { authKey: "auth-key", customerKey: CUSTOMER, billing: "month" as const, ticket: prepared.ticket };
  const results = await Promise.all([env.service.confirm(account, input), env.service.confirm(account, input)]);
  assert.deepEqual(results.filter((result) => result.ok), [{ ok: true, status: "active" }]);
  assert.deepEqual(results.find((result) => !result.ok), { ok: false, reason: "pending" });
  assert.deepEqual(env.toss.approved, ["pro_order_0001"]);
  assert.deepEqual(env.toss.deleted, []);
  assert.equal(env.row().billingKey, "billing-key-1");
});

test("카드를 저장하지 못하면 새 카드를 지우고, 저장은 됐는데 응답만 잃었으면 등록을 마친다", async () => {
  for (const committed of [false, true]) {
    const env = setup();
    await env.service.prepare(account, "month");
    const update = env.store.update;
    env.store.update = async (...args) => {
      env.store.update = update;
      if (committed) await update(...args);
      throw new Error("db down");
    };
    const result = await env.service.confirm(account, { authKey: "auth-key", customerKey: CUSTOMER, billing: "month", ticket: null });
    assert.deepEqual(result, committed ? { ok: true, status: "trialing" } : { ok: false, reason: "store_error" });
    assert.deepEqual(env.toss.deleted, committed ? [] : ["billing-key-1"]);
    assert.equal(env.plan.tier, committed ? "pro" : "free");
  }
});

// ── 끝난 구독의 플랜 ────────────────────────────────────────────

test("만료할 때 플랜 반영이 한 번 실패해도 다음 실행이 Pro 를 끈다", async () => {
  const env = await dueToday();
  env.toss.next(() => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED);
  for (let day = 0; day < 3; day += 1) {
    env.plan.fail = day === 2;
    await env.service.runDue();
    env.advance(1);
  }
  assert.equal(env.row().status, "expired");
  env.plan.fail = false;
  await env.service.runDue();
  assert.equal(env.plan.tier, "free");
});

test("만료할 때 토스 카드 삭제가 늦어져도 함수 실행 시간 안에 Pro 를 끈다", async (t) => {
  const env = await dueToday();
  env.toss.next(() => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED, () => LIMIT_EXCEEDED);
  await env.service.runDue();
  env.advance(1);
  await env.service.runDue();
  env.advance(1);
  const asked: number[] = [];
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, "timeout", (ms: number) => {
    asked.push(ms);
    return timeout(ms);
  });
  let tierWhileDeleting: PlanTier | undefined;
  env.toss.state.remove = async () => {
    tierWhileDeleting = env.plan.tier;
    return new Response(null, { status: 200 });
  };
  await env.service.runDue();
  assert.equal(env.row().status, "expired");
  assert.equal(tierWhileDeleting, "free", "카드 삭제를 기다리기 전에 플랜부터 내린다");
  assert.ok(asked.reduce((sum, ms) => sum + ms, 0) < 60_000, `최대 대기: ${asked.join("+")}ms`);
});
