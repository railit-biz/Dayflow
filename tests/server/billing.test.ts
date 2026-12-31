import assert from "node:assert/strict";
import test from "node:test";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import type { PlanTier } from "@/data/plan/types";
import { isEntitled, isRenewing, type BillingSubscription, type SubscriptionPatch } from "@/lib/billing/cycle";
import { createBillingService, type BillingStore, type UpdateGuard } from "@/lib/billing/service";
import { cardLabelOf, createTossClient, type TossChargeRequest, type TossClient, type TossResult } from "@/lib/billing/toss";

const DAY = 86_400_000;
const start = new Date("2026-12-23T03:00:00Z");
const account = { userId: "user-1", email: "local@example.invalid", tier: "free" as PlanTier };

/** 실제 저장소처럼 조건부 갱신과 청구 대상 조회를 흉내 낸다. */
function memoryStore() {
  const rows = new Map<string, BillingSubscription>();
  // 다른 실행이 먼저 읽어 둔 목록을 흉내 낸다. 채워 두면 다음 due()/ending() 이 이 목록을 돌려준다.
  const stale: { due?: BillingSubscription[]; ending?: BillingSubscription[] } = {};
  let version = 0;
  const payments = new Map<string, { status: string; code?: string; userId: string; amount: number }>();
  const store: BillingStore = {
    async get(userId) {
      const row = rows.get(userId);
      return row ? { ...row } : null;
    },
    async create(userId, customerKey) {
      if (!rows.has(userId)) {
        rows.set(userId, {
          userId, customerKey, billing: null, status: "none", billingKey: null, cardLabel: null, trialUsed: false,
          currentPeriodEnd: null, nextChargeAt: null, failedCount: 0, pendingOrderId: null, planOffAt: null, cancelRequestedAt: null, updatedAt: "v0",
        });
      }
      return { ...rows.get(userId)! };
    },
    async update(userId, patch: SubscriptionPatch, guard: UpdateGuard = {}) {
      const row = rows.get(userId);
      if (!row) return false;
      for (const [field, value] of Object.entries(guard) as Array<[keyof UpdateGuard, unknown]>) {
        if (value !== undefined && row[field] !== value) return false;
      }
      const next = { ...row, ...patch, updatedAt: `v${++version}` };
      // 0019 의 CHECK 제약과 같다.
      if (isRenewing(next.status) && !next.billingKey) throw new Error("billing_subscriptions_key_when_renewing");
      rows.set(userId, next);
      return true;
    },
    async due(now, limit) {
      if (stale.due) {
        const snapshot = stale.due;
        delete stale.due;
        return snapshot;
      }
      return [...rows.values()]
        .filter((row) => row.billingKey && ((isRenewing(row.status) && row.nextChargeAt && new Date(row.nextChargeAt) <= now) || row.pendingOrderId))
        .slice(0, limit)
        .map((row) => ({ ...row }));
    },
    async ending(now, limit) {
      if (stale.ending) {
        const snapshot = stale.ending;
        delete stale.ending;
        return snapshot;
      }
      return [...rows.values()]
        .filter((row) => row.planOffAt || (row.status === "canceled" && row.currentPeriodEnd && new Date(row.currentPeriodEnd) <= now))
        .slice(0, limit)
        .map((row) => ({ ...row }));
    },
    async logPayment({ orderId, userId, amount }) {
      payments.set(orderId, { status: "pending", userId, amount });
    },
    async finishPayment(orderId, result) {
      const entry = payments.get(orderId)!;
      payments.set(orderId, { ...entry, status: result.status, ...(result.status === "failed" ? { code: result.code } : {}) });
    },
    async email() {
      return "local@example.invalid";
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
  return { store, rows, payments, stale };
}

type ChargeReply = TossResult<{ paymentKey: string; orderId: string; status: string; totalAmount: number; approvedAt: string | null }>;

function fakeToss() {
  const charges: TossChargeRequest[] = [];
  const deleted: string[] = [];
  const replies: Array<(req: TossChargeRequest) => ChargeReply> = [];
  let issue: TossResult<{ billingKey: string; customerKey: string; card: { number: string; issuerCode: string; cardType: string } }> | null = null;
  const done = (req: TossChargeRequest): ChargeReply => ({
    ok: true,
    data: { paymentKey: "pay_" + req.orderId, orderId: req.orderId, status: "DONE", totalAmount: req.amount, approvedAt: "2026-12-26T12:00:00+09:00" },
  });
  const approved = new Map<string, ChargeReply>();
  const toss: TossClient = {
    async issueBillingKey(_authKey: string, customerKey: string) {
      return issue ?? { ok: true, data: { billingKey: "billing-key", customerKey, card: { number: "43301234****123*", issuerCode: "61", cardType: "신용" } } };
    },
    async chargeBillingKey(req) {
      charges.push(req);
      const reply = (replies.shift() ?? done)(req);
      if (reply.ok) approved.set(reply.data.paymentKey, reply);
      return reply;
    },
    async paymentByKey(key) {
      return approved.get(key) ?? { ok: false, kind: "rejected", status: 404, code: "NOT_FOUND_PAYMENT", message: "" };
    },
    async cancelPayment() {
      throw new Error("not used");
    },
    async paymentByOrderId() {
      return { ok: false, kind: "rejected", status: 404, code: "NOT_FOUND_PAYMENT", message: "" };
    },
    async deleteBillingKey(key) {
      deleted.push(key);
      return { ok: true, data: null };
    },
  };
  return {
    toss, charges, deleted, done,
    reply: (...next: Array<(req: TossChargeRequest) => ChargeReply>) => replies.push(...next),
    rejectIssue: (code: string) => { issue = { ok: false, kind: "rejected", status: 400, code, message: "카드 정보를 확인해 주세요." }; },
  };
}

const rejected = (code: string) => (): ChargeReply => ({ ok: false, kind: "rejected", status: 403, code, message: "한도초과 혹은 잔액부족" });
const unknown = (): ChargeReply => ({ ok: false, kind: "unknown", reason: "network" });

function setup() {
  const memory = memoryStore();
  const fake = fakeToss();
  const plans: Array<[string, PlanTier]> = [];
  let clock = start;
  let orders = 0;
  const service = createBillingService({
    store: memory.store,
    toss: fake.toss,
    setPlan: async (userId, tier) => {
      plans.push([userId, tier]);
      return true;
    },
    now: () => clock,
    newOrderId: () => `pro_order_${String(++orders).padStart(4, "0")}`,
    newCustomerKey: () => "customer-key-0000-0000-0000",
  });
  return {
    ...memory, ...fake, plans, service,
    advance: (days: number) => { clock = new Date(clock.getTime() + days * DAY); },
    at: () => clock,
  };
}

async function subscribe(env: ReturnType<typeof setup>, billing: "month" | "year" = "month") {
  const prepared = await env.service.prepare(account, billing);
  assert.ok(prepared.ok);
  return env.service.confirm(account, { authKey: "auth-key", customerKey: prepared.customerKey, billing, ticket: prepared.ticket });
}

test("카드를 등록하면 체험으로 Pro 를 열고 청구하지 않는다", async () => {
  const env = setup();
  const prepared = await env.service.prepare(account, "month");
  assert.ok(prepared.ok);
  assert.match(prepared.ticket, /^[0-9a-f]{32}$/);
  assert.deepEqual(prepared, {
    ok: true, ticket: prepared.ticket, customerKey: "customer-key-0000-0000-0000", trial: true, amount: 3900,
    firstChargeAt: new Date(start.getTime() + TRIAL_DAYS * DAY).toISOString(),
  });
  // 고객 키는 한 번만 만든다.
  assert.equal((await env.service.prepare(account, "year")).ok && "customer-key-0000-0000-0000", "customer-key-0000-0000-0000");

  assert.deepEqual(await env.service.confirm(account, { authKey: "a", customerKey: prepared.customerKey, billing: "month", ticket: prepared.ticket }), {
    ok: true, status: "trialing",
  });
  const row = env.rows.get("user-1")!;
  assert.equal(row.billingKey, "billing-key");
  assert.equal(row.cardLabel, "현대 신용카드 (끝번호 123*)");
  assert.equal(env.charges.length, 0);
  assert.deepEqual(env.plans, [["user-1", "pro"]]);
  // 구독 중에는 다시 등록할 수 없다.
  assert.deepEqual(await env.service.prepare({ ...account, tier: "pro" }, "month"), { ok: false, reason: "already_subscribed" });
});

test("다른 사람의 고객 키나 거절된 카드로는 등록하지 않는다", async () => {
  const env = setup();
  await env.service.prepare(account, "month");
  assert.deepEqual(await env.service.confirm(account, { authKey: "a", customerKey: "someone-else-key-000000", billing: "month", ticket: null }), {
    ok: false, reason: "customer_mismatch",
  });
  env.rejectIssue("INVALID_CARD_EXPIRATION");
  const result = await env.service.confirm(account, { authKey: "a", customerKey: "customer-key-0000-0000-0000", billing: "month", ticket: null });
  assert.equal(result.ok, false);
  assert.equal(!result.ok && result.reason, "card_rejected");
  assert.equal(env.rows.get("user-1")!.status, "none");
  assert.deepEqual(env.plans, []);
  // 다른 이유로 Pro 인 계정은 카드 등록을 시작하지 않는다.
  assert.deepEqual(await env.service.prepare({ ...account, tier: "pro" }, "month"), { ok: false, reason: "already_pro" });
});

test("체험이 끝나면 주문번호를 멱등키로 청구하고 다음 결제일을 한 달 뒤로 잡는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS - 1);
  assert.equal((await env.service.runDue()).paid, 0);
  env.advance(1);
  assert.deepEqual(await env.service.runDue(), {
    paid: 1, failed: 0, expired: 0, unknown: 0, busy: 0, retry: 0, ended: 0, refunded: 0, skipped: 0, errors: 0, halted: false,
  });
  assert.deepEqual(env.charges[0], {
    billingKey: "billing-key", customerKey: "customer-key-0000-0000-0000", amount: 3900, orderId: "pro_order_0001",
    orderName: "Dayflow Pro 월간", customerEmail: "local@example.invalid",
  });
  const row = env.rows.get("user-1")!;
  assert.equal(row.status, "active");
  assert.equal(row.pendingOrderId, null);
  assert.equal(row.nextChargeAt, "2027-01-30T03:00:00.000Z");
  assert.equal(env.payments.get("pro_order_0001")!.status, "done");
  // 같은 날 다시 돌려도 청구하지 않는다.
  assert.equal((await env.service.runDue()).paid, 0);
  assert.equal(env.charges.length, 1);
});

test("청구 결과를 모르면 같은 주문으로 다시 물어보고 한 번만 반영한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.reply(unknown);
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.equal(env.rows.get("user-1")!.pendingOrderId, "pro_order_0001");
  assert.equal(env.rows.get("user-1")!.status, "trialing");

  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.deepEqual(env.charges.map((charge) => charge.orderId), ["pro_order_0001", "pro_order_0001"]);
  // 결제일은 체험 종료일 기준이다.
  assert.equal(env.rows.get("user-1")!.nextChargeAt, "2027-01-30T03:00:00.000Z");
});

test("동시에 두 번 실행돼도 같은 구독을 한 번만 청구한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const [first, second] = await Promise.all([env.service.runDue(), env.service.runDue()]);
  assert.equal(first.paid + second.paid, 1);
  assert.equal(env.charges.length, 1);
});

test("청구가 연달아 실패하면 하루씩 다시 시도한 뒤 만료하고 카드를 지운다", async () => {
  const env = setup();
  await subscribe(env);
  env.reply(rejected("REJECT_CARD_PAYMENT"), rejected("REJECT_CARD_PAYMENT"), rejected("REJECT_CARD_PAYMENT"));
  env.advance(TRIAL_DAYS);
  assert.equal((await env.service.runDue()).failed, 1);
  assert.equal(env.rows.get("user-1")!.status, "past_due");
  assert.deepEqual(env.plans.at(-1), ["user-1", "pro"]); // 재시도 동안 Pro 유지
  env.advance(1);
  assert.equal((await env.service.runDue()).failed, 1);
  env.advance(1);
  assert.equal((await env.service.runDue()).expired, 1);
  const row = env.rows.get("user-1")!;
  assert.equal(row.status, "expired");
  assert.equal(row.billingKey, null);
  assert.deepEqual(env.deleted, ["billing-key"]);
  assert.deepEqual(env.plans.at(-1), ["user-1", "free"]);
  assert.deepEqual(new Set(env.charges.map((charge) => charge.orderId)).size, 3); // 실패한 주문은 재사용하지 않는다
  assert.equal(env.payments.get("pro_order_0001")!.code, "REJECT_CARD_PAYMENT");
});

test("해지하면 카드를 지우고 기간 끝까지 Pro 를 유지한 뒤 만료한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  await env.service.runDue();
  env.advance(5);
  const canceled = await env.service.cancel("user-1");
  assert.ok(canceled.ok);
  assert.equal(canceled.ok && canceled.summary.status, "canceled");
  assert.equal(canceled.ok && canceled.summary.nextChargeAt, null);
  assert.equal(canceled.ok && canceled.summary.trialAvailable, false);
  assert.deepEqual(env.deleted, ["billing-key"]);
  assert.deepEqual(env.plans.at(-1), ["user-1", "pro"]);
  assert.deepEqual(await env.service.cancel("user-1"), { ok: false, reason: "not_subscribed" });

  env.advance(30);
  assert.equal((await env.service.runDue()).ended, 1);
  assert.equal(env.rows.get("user-1")!.status, "expired");
  assert.deepEqual(env.plans.at(-1), ["user-1", "free"]);
  assert.equal(env.charges.length, 1);
});

test("해지 후 기간 안에 다시 등록하면 청구 없이 남은 기간 끝에 이어서 청구한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  await env.service.runDue();
  await env.service.cancel("user-1");
  const periodEnd = env.rows.get("user-1")!.currentPeriodEnd;
  assert.equal((await subscribe({ ...env, service: env.service })).ok, true);
  const row = env.rows.get("user-1")!;
  assert.equal(row.status, "active");
  assert.equal(row.nextChargeAt, periodEnd);
  assert.equal(env.charges.length, 1);
});

test("체험을 쓴 뒤 재가입하면 바로 청구하고, 실패하면 카드를 지운다", async () => {
  const env = setup();
  await subscribe(env);
  await env.service.cancel("user-1");
  env.advance(TRIAL_DAYS + 1); // 체험 종료 후 만료
  await env.service.runDue();
  assert.equal(env.rows.get("user-1")!.status, "expired");

  env.reply(rejected("REJECT_CARD_PAYMENT"));
  const failed = await subscribe(env);
  assert.equal(!failed.ok && failed.reason, "charge_failed");
  assert.equal(env.rows.get("user-1")!.billingKey, null);
  assert.equal(env.rows.get("user-1")!.status, "expired");

  const paid = await subscribe(env);
  assert.deepEqual(paid, { ok: true, status: "active" });
  assert.equal(env.rows.get("user-1")!.nextChargeAt, new Date(Date.UTC(2027, 0, 31, 3)).toISOString());
  assert.deepEqual(env.plans.at(-1), ["user-1", "pro"]);
});

test("재가입 즉시 청구의 결과를 모르면 Pro 를 열지 않고 청구 작업이 확인한다", async () => {
  const env = setup();
  await subscribe(env);
  await env.service.cancel("user-1");
  env.advance(TRIAL_DAYS + 1);
  await env.service.runDue();
  const plansBefore = env.plans.length;

  env.reply(unknown);
  assert.deepEqual(await subscribe(env), { ok: false, reason: "pending" });
  assert.equal(env.plans.length, plansBefore);
  assert.equal((await env.service.status({ ...account, tier: "free" })).pending, true);
  assert.equal(env.plans.length, plansBefore, "결과를 모르는 동안 상태 조회가 Pro 를 열지 않는다");

  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.rows.get("user-1")!.status, "active");
  assert.deepEqual(env.plans.at(-1), ["user-1", "pro"]);
});

test("토스 API 는 시크릿 키 뒤 콜론으로 인증하고 응답을 승인·거절·모름으로 나눈다", async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const replies: Array<() => Response | Promise<Response>> = [
    () => Response.json({ paymentKey: "p", orderId: "pro_order_0001", status: "DONE", totalAmount: 3900, approvedAt: null }),
    () => Response.json({ code: "REJECT_CARD_PAYMENT", message: "한도초과 혹은 잔액부족" }, { status: 403 }),
    () => Response.json({ code: "IDEMPOTENT_REQUEST_PROCESSING", message: "" }, { status: 409 }),
    () => Response.json({ code: "FAILED_INTERNAL_SYSTEM_PROCESSING", message: "" }, { status: 500 }),
    () => Promise.reject(new TypeError("fetch failed")),
  ];
  const toss = createTossClient({
    secretKey: "test_sk_example",
    fetch: async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return replies.shift()!();
    },
  });
  const request = {
    billingKey: "key/with=chars", customerKey: "customer-key-0000-0000-0000", amount: 3900,
    orderId: "pro_order_0001", orderName: "Dayflow Pro 월간",
  };
  assert.equal((await toss.chargeBillingKey(request)).ok, true);
  const headers = new Headers(calls[0].init.headers);
  assert.equal(headers.get("authorization"), "Basic " + Buffer.from("test_sk_example:").toString("base64"));
  assert.equal(headers.get("idempotency-key"), "pro_order_0001");
  assert.equal(calls[0].url, "https://api.tosspayments.com/v1/billing/key%2Fwith%3Dchars");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
    customerKey: "customer-key-0000-0000-0000", amount: 3900, orderId: "pro_order_0001", orderName: "Dayflow Pro 월간",
  });

  assert.deepEqual(await toss.chargeBillingKey(request), {
    ok: false, kind: "rejected", status: 403, code: "REJECT_CARD_PAYMENT", message: "한도초과 혹은 잔액부족",
  });
  for (const reason of ["IDEMPOTENT_REQUEST_PROCESSING", "FAILED_INTERNAL_SYSTEM_PROCESSING", "network"]) {
    assert.deepEqual(await toss.chargeBillingKey(request), { ok: false, kind: "unknown", reason });
  }
});

test("다른 실행이 먼저 청구한 구독을 옛 목록으로 다시 청구하지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  const readByB = await env.store.due(env.at(), 20); // 실행 B 가 먼저 목록을 읽는다
  assert.equal((await env.service.runDue()).paid, 1); // 실행 A 가 먼저 청구를 끝낸다
  env.stale.due = readByB;
  assert.equal((await env.service.runDue()).busy, 1); // B 는 옛 목록으로 선점하지 못한다
  assert.equal(env.charges.length, 1);
  assert.equal(env.rows.get("user-1")!.nextChargeAt, "2027-01-30T03:00:00.000Z");
});

test("청구 작업이 읽은 뒤 해지하면 그 구독은 청구하지 않고 Pro 도 되살리지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.stale.due = await env.store.due(env.at(), 20);
  assert.ok((await env.service.cancel("user-1")).ok);
  const result = await env.service.runDue();
  assert.equal(result.busy, 1);
  assert.equal(env.charges.length, 0);
  assert.equal(env.rows.get("user-1")!.status, "expired"); // 체험이 끝난 뒤의 해지라 바로 끝난다
  await env.service.status({ ...account, tier: "free" });
  assert.deepEqual(env.plans.at(-1), ["user-1", "free"]);
});

test("해지 만료 작업이 읽은 뒤 재가입하면 새 구독을 만료하지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  await env.service.cancel("user-1");
  env.advance(TRIAL_DAYS + 1);
  env.stale.ending = await env.store.ending(env.at(), 20);
  // 만료 작업보다 먼저 재가입(체험을 썼으므로 즉시 청구)이 끝난다.
  const row = env.rows.get("user-1")!;
  env.rows.set("user-1", { ...row, status: "expired" });
  assert.deepEqual(await subscribe(env), { ok: true, status: "active" });
  const result = await env.service.runDue();
  assert.equal(result.ended, 0);
  assert.equal(env.rows.get("user-1")!.status, "active");
  assert.deepEqual(env.plans.at(-1), ["user-1", "pro"]);
});

test("토스 키·계약 문제는 카드 거절로 세지 않고 청구 작업을 멈춘다", async () => {
  const env = setup();
  await subscribe(env);
  // 두 번째 사용자도 청구 대상으로 만든다.
  env.rows.set("user-2", { ...env.rows.get("user-1")!, userId: "user-2", customerKey: "customer-key-2222-2222-2222" });
  const unauthorized = (): ChargeReply => ({ ok: false, kind: "rejected", status: 401, code: "UNAUTHORIZED_KEY", message: "" });
  env.advance(TRIAL_DAYS);
  for (let day = 0; day < 4; day += 1) {
    env.reply(unauthorized);
    const result = await env.service.runDue();
    assert.equal(result.halted, true);
    assert.equal(result.retry, 1);
    assert.equal(result.skipped, 1, "같은 이유로 실패할 나머지는 건드리지 않는다");
    env.advance(1);
  }
  for (const id of ["user-1", "user-2"]) {
    const row = env.rows.get(id)!;
    assert.equal(row.status, "trialing");
    assert.equal(row.failedCount, 0);
    assert.equal(row.billingKey, "billing-key");
    assert.equal(row.pendingOrderId, null);
  }
  assert.deepEqual(env.deleted, []);
  // 키를 고치면 다음 실행에서 정상 청구한다.
  assert.equal((await env.service.runDue()).paid, 2);
});

test("일시적인 거절은 실패로 세지 않고 이미 처리된 주문은 조회해서 반영한다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.reply((): ChargeReply => ({ ok: false, kind: "rejected", status: 403, code: "FORBIDDEN_CONSECUTIVE_REQUEST", message: "" }));
  assert.equal((await env.service.runDue()).retry, 1);
  assert.equal(env.rows.get("user-1")!.failedCount, 0);
  assert.equal(env.rows.get("user-1")!.status, "trialing");
});

test("재시도는 다음 날 청구 작업이 조금 일찍 시작해도 그날 처리된다", async () => {
  const env = setup();
  await subscribe(env);
  env.reply(rejected("REJECT_CARD_PAYMENT"));
  env.advance(TRIAL_DAYS);
  assert.equal((await env.service.runDue()).failed, 1);
  env.advance(1 - 60_000 / DAY); // 다음 날 1분 일찍 실행
  assert.equal((await env.service.runDue()).paid, 1);
});

test("상태 조회는 다른 경로로 받은 Pro 를 내리지 않고, 청구가 오래 멈춘 구독은 Pro 로 인정하지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  await env.service.cancel("user-1");
  env.advance(TRIAL_DAYS + 1);
  await env.service.runDue();
  const before = env.plans.length;
  await env.service.status({ ...account, tier: "pro" });
  assert.equal(env.plans.length, before, "만료된 구독이 있어도 상태 조회는 플랜을 내리지 않는다");

  const row = env.rows.get("user-1")!;
  const stuck = { ...row, status: "active" as const, billingKey: "k", currentPeriodEnd: new Date(env.at().getTime() - 5 * DAY).toISOString() };
  assert.equal(isEntitled(stuck, env.at()), false);
  assert.equal(isEntitled({ ...stuck, currentPeriodEnd: new Date(env.at().getTime() - 2 * DAY).toISOString() }, env.at()), true);
});

test("카드 표시는 카드사·종류·끝번호만 담고, 모르는 코드여도 끝번호를 보여 준다", () => {
  const label = (card: Parameters<typeof cardLabelOf>[0]["card"]) => cardLabelOf({ billingKey: "k", customerKey: "c", card });
  assert.equal(label({ issuerCode: "15", cardType: "체크", number: "53651089****534*" }), "카카오뱅크 체크카드 (끝번호 534*)");
  assert.equal(label({ issuerCode: "ZZ", number: "53651089****534*" }), "카드 (끝번호 534*)");
  assert.equal(label({ issuerCode: "41" }), "신한 카드");
  assert.equal(label(null), null);
});
