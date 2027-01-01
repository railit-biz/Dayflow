import assert from "node:assert/strict";
import { test } from "node:test";
import { GET as runCron } from "../../app/api/cron/billing/route";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import { safeReceiptUrl } from "@/lib/billing/history";
import { describeBilling } from "@/lib/billing/messages";
import { createPortoneClient, portoneConfigFromEnv, portoneWindow, usesPortone } from "@/lib/billing/portone";
import { billingDepsFromEnv } from "@/lib/billing/server";
import { reconcilePortoneOrder } from "@/lib/billing/portone-webhook";
import { createBillingService } from "@/lib/billing/service";
import { billingSetupProblem } from "@/lib/billing/setup";
import { cardLabelOf, classifyRejection } from "@/lib/billing/toss";
import { parseRefundArgs, runRefund } from "../../scripts/lib/refund-command";
import { account, paidEnv, setup, subscribe } from "./billing-fake";

const ORDER = "pro_0123456789abcdef";
const CUSTOMER = "customer-key-0000-0000-0000";
const config = { storeId: "store-1", channelKey: "channel-1", apiSecret: "secret", test: false };

type Reply = { status?: number; json?: unknown } | "down";
interface Call { method: string; url: URL; body: Record<string, unknown>; headers: Headers }

function client(answer: (call: Call) => Reply, extra = {}) {
  const calls: Call[] = [];
  const portone = createPortoneClient({
    ...config, lookupDelayMs: 0, ...extra,
    fetch: async (input, init) => {
      const call = {
        method: init!.method!, url: new URL(String(input)),
        body: init?.body ? JSON.parse(String(init.body)) : {}, headers: new Headers(init!.headers),
      };
      calls.push(call);
      const reply = answer(call);
      if (reply === "down") throw new Error("network");
      return new Response(JSON.stringify(reply.json), { status: reply.status ?? 200 });
    },
  });
  return { portone, calls };
}

const payment = (extra: Record<string, unknown> = {}, cancelled = 0) => ({
  id: ORDER, storeId: "store-1", status: "PAID", currency: "KRW", paidAt: "2026-12-31T03:00:00Z",
  amount: { total: 3900, paid: 3900, cancelled }, ...extra,
});
const error = (status: number, type: string, extra = {}): Reply => ({ status, json: { type, message: "", ...extra } });
const missing = error(404, "PAYMENT_NOT_FOUND");
const cancellation = (status: string, totalAmount = 1000) => ({
  status, id: "cancel-1", totalAmount, reason: "환불", requestedAt: "2026-12-31T04:00:00Z",
  ...(status === "SUCCEEDED" ? { cancelledAt: "2026-12-31T04:00:01Z" } : {}),
});
const charge = { billingKey: "key/1", customerKey: CUSTOMER, amount: 3900, orderId: ORDER, orderName: "Dayflow Pro 월간", customerEmail: "local@example.invalid" };
/** 청구 응답과, 이어지는 결제 조회의 응답. */
const charging = (post: Reply, get: Reply) => client(({ method }) => (method === "POST" ? post : get));

test("청구는 주문번호를 결제 번호와 멱등키로 쓰고, 금액과 상태를 다시 조회해 돌려준다", async () => {
  const { portone, calls } = charging({ json: { payment: { pgTxId: "tx", paidAt: "x" } } }, { json: payment({ receiptUrl: "https://pg-web.kakao.com/r" }) });
  const result = await portone.chargeBillingKey(charge);
  assert.ok(result.ok);
  assert.deepEqual([result.data.status, result.data.paymentKey, result.data.orderId, result.data.totalAmount, result.data.balanceAmount], ["DONE", ORDER, ORDER, 3900, 3900]);
  assert.equal(calls[0].url.href, `https://api.portone.io/payments/${ORDER}/billing-key`);
  assert.equal(calls[0].headers.get("authorization"), "PortOne secret");
  assert.equal(calls[0].headers.get("idempotency-key"), `"${ORDER}"`);
  assert.deepEqual(calls[0].body, {
    storeId: "store-1", billingKey: "key/1", channelKey: "channel-1", orderName: "Dayflow Pro 월간",
    customer: { id: CUSTOMER }, amount: { total: 3900 }, currency: "KRW",
  });
  assert.equal(calls[1].url.href, `https://api.portone.io/payments/${ORDER}?storeId=store-1`);
});

test("502 와 시간 초과, 이미 결제됨은 결제 조회로 정한다", async () => {
  const pg = error(502, "PG_PROVIDER", { pgCode: "-1", pgMessage: "한도 초과" });
  const failed = { json: payment({ status: "FAILED", failure: { pgCode: "-1", pgMessage: "한도 초과" } }) };
  const outcome = async (post: Reply, get: Reply) => {
    const result = await charging(post, get).portone.chargeBillingKey(charge);
    return result.ok ? "ok" : result.kind === "rejected" ? classifyRejection(result.code) : "unknown";
  };
  for (const post of [pg, "down", error(409, "ALREADY_PAID"), error(409, "IDEMPOTENCY_OUTSTANDING_REQUEST"), { status: 504, json: null }] as Reply[]) {
    const name = JSON.stringify(post);
    assert.equal(await outcome(post, { json: payment() }), "ok", name);
    assert.equal(await outcome(post, failed), "declined", name);
    assert.equal(await outcome(post, missing), "unknown", name);
    assert.equal(await outcome(post, "down"), "unknown", name);
    for (const status of ["READY", "PAY_PENDING", "VIRTUAL_ACCOUNT_ISSUED"]) assert.equal(await outcome(post, { json: payment({ status }) }), "unknown", name + status);
  }
  const declined = await charging(pg, failed).portone.chargeBillingKey(charge);
  assert.deepEqual(declined, { ok: false, kind: "rejected", status: 402, code: "PAYMENT_FAILED", message: "-1 한도 초과" });
  // 성공이라고 했는데 조회로 확인되지 않으면 승인으로도 거절로도 보지 않는다.
  for (const get of [missing, failed, "down", { json: payment({ id: "other" }) }, { json: payment({ storeId: "store-2" }) }, { json: payment({ amount: {} }) }] as Reply[]) {
    assert.equal(await outcome({ json: { payment: {} } }, get), "unknown");
  }
});

test("우리 설정 문제는 청구 작업을 멈추고, 없는 빌링키는 거절이며, 둘 다 조회하지 않는다", async () => {
  const cases: Array<[Reply, string]> = [
    [error(401, "UNAUTHORIZED"), "merchant"], [{ status: 401, json: null }, "merchant"], [error(403, "FORBIDDEN"), "merchant"],
    [error(400, "INVALID_REQUEST"), "merchant"], [error(404, "CHANNEL_NOT_FOUND"), "merchant"],
    [error(404, "BILLING_KEY_NOT_FOUND"), "declined"], [error(409, "BILLING_KEY_ALREADY_DELETED"), "declined"],
  ];
  for (const [reply, kind] of cases) {
    const { portone, calls } = charging(reply, { json: payment() });
    const result = await portone.chargeBillingKey(charge);
    assert.equal(!result.ok && result.kind === "rejected" && classifyRejection(result.code), kind, JSON.stringify(reply));
    assert.equal(calls.length, 1);
  }
});

test("결제 조회는 없는 결제만 NOT_FOUND_PAYMENT 로 답한다", async () => {
  const none = await client(() => missing).portone.paymentByOrderId(ORDER);
  assert.deepEqual(!none.ok && none.kind === "rejected" && [none.status, none.code], [404, "NOT_FOUND_PAYMENT"]);
  const proxy = await client(() => ({ status: 404, json: {} })).portone.paymentByOrderId(ORDER);
  assert.equal(!proxy.ok && proxy.kind, "unknown");
});

const issued = (extra: Record<string, unknown> = {}) => ({
  status: "ISSUED", billingKey: "key-1", storeId: "store-1", customer: { id: CUSTOMER },
  channels: [{ type: "LIVE", key: "channel-1" }], methods: [{ type: "BillingKeyPaymentMethodEasyPay", provider: "KAKAOPAY" }], ...extra,
});

test("빌링키는 우리 상점·채널에서 본인이 발급한 것만 받는다", async () => {
  const code = async (json: unknown, extra = {}) => {
    const result = await client(() => ({ json }), extra).portone.issueBillingKey("key-1", CUSTOMER);
    return result.ok ? "ok" : result.kind === "rejected" ? result.code : "unknown";
  };
  assert.equal(await code(issued()), "ok");
  assert.equal(await code(issued({ customer: { id: "someone-else" } })), "CUSTOMER_MISMATCH");
  assert.equal(await code(issued({ customer: {} })), "CUSTOMER_MISMATCH");
  assert.equal(await code(issued({ status: "DELETED" })), "BILLING_KEY_ALREADY_DELETED");
  assert.equal(await code(issued({ storeId: "store-2" })), "BILLING_KEY_CHANNEL_MISMATCH");
  assert.equal(await code(issued({ channels: [] })), "BILLING_KEY_CHANNEL_MISMATCH");
  assert.equal(await code(issued({ channels: [{ type: "LIVE", key: "channel-2" }] })), "BILLING_KEY_CHANNEL_MISMATCH");
  assert.equal(await code(issued({ billingKey: "key-2" })), "unknown");
  // 운영은 테스트 채널을, 개발은 실 채널을 거절한다.
  const testKey = issued({ channels: [{ type: "TEST", key: "channel-1" }] });
  assert.equal(await code(testKey), "BILLING_KEY_CHANNEL_MISMATCH");
  assert.equal(await code(testKey, { test: true }), "ok");
  assert.equal(await code(issued(), { test: true }), "BILLING_KEY_CHANNEL_MISMATCH");
});

test("카드 이름을 모르면 카카오페이라고만 쓴다", async () => {
  const label = async (method: unknown) => {
    const result = await client(() => ({ json: issued({ methods: [{ type: "BillingKeyPaymentMethodEasyPay", method }] }) })).portone.issueBillingKey("key-1", CUSTOMER);
    return result.ok && cardLabelOf(result.data);
  };
  assert.equal(await label(undefined), "카카오페이");
  assert.equal(await label({ type: "BillingKeyPaymentMethodEasyPayCharge" }), "카카오페이");
  assert.equal(await label({ type: "BillingKeyPaymentMethodCard", card: { number: "1234" } }), "카카오페이");
  assert.equal(await label({ type: "BillingKeyPaymentMethodCard", card: { name: "신한카드" } }), "카카오페이 · 신한카드");
  const view = describeBilling({
    status: "active", billing: "month", cardLabel: "카카오페이", currentPeriodEnd: null, nextChargeAt: null,
    amount: null, pending: false, cancelRequested: false, trialAvailable: false,
  });
  assert.deepEqual(view?.lines, ["결제 수단 카카오페이"]);
});

test("이미 지웠거나 없는 빌링키를 지우면 성공이고, 다른 실패는 그대로 알린다", async () => {
  const remove = async (reply: Reply) => (await client(() => reply).portone.deleteBillingKey("key-1")).ok;
  assert.equal(await remove({ json: { deletedAt: "x" } }), true);
  assert.equal(await remove(error(404, "BILLING_KEY_NOT_FOUND")), true);
  assert.equal(await remove(error(409, "BILLING_KEY_ALREADY_DELETED")), true);
  assert.equal(await remove(error(409, "PAYMENT_SCHEDULE_ALREADY_EXISTS")), false);
  assert.equal(await remove("down"), false);
});

const cancelRequest = { paymentKey: ORDER, reason: "고객 요청", amount: 1000, remaining: 3900, idempotencyKey: "refund_key_0123456789" };

test("부분 취소는 남은 금액을 함께 보내고, 끝난 취소를 취소 번호로 돌려준다", async () => {
  let canceled = false;
  const { portone, calls } = client(({ method }) => {
    if (method === "GET") return { json: canceled ? payment({ status: "PARTIAL_CANCELLED", cancellations: [cancellation("SUCCEEDED"), cancellation("FAILED")] }, 1000) : payment() };
    canceled = true;
    return { json: { cancellation: cancellation("SUCCEEDED") } };
  });
  const result = await portone.cancelPayment(cancelRequest);
  assert.ok(result.ok);
  assert.deepEqual([result.data.status, result.data.balanceAmount], ["PARTIAL_CANCELED", 2900]);
  assert.deepEqual(result.data.cancels![0], {
    cancelAmount: 1000, cancelReason: "환불", canceledAt: "2026-12-31T04:00:01Z", transactionKey: "cancel-1", cancelStatus: "DONE",
  });
  const sent = calls.find((call) => call.method === "POST")!;
  assert.deepEqual(sent.body, { storeId: "store-1", reason: "고객 요청", amount: 1000, currentCancellableAmount: 3900 });
  assert.equal(sent.headers.get("idempotency-key"), '"refund_key_0123456789"');
});

test("대기 중인 취소는 환불로 세지 않고, 그동안 다시 취소하지 않는다", async () => {
  const kind = async (answer: Parameters<typeof client>[0]) => {
    const { portone, calls } = client(answer);
    const result = await portone.cancelPayment(cancelRequest);
    return [result.ok ? "ok" : result.kind, calls.filter((call) => call.method === "POST").length];
  };
  assert.deepEqual(await kind(({ method }) => ({ json: method === "GET" ? payment() : { cancellation: cancellation("REQUESTED") } })), ["unknown", 1]);
  assert.deepEqual(await kind(({ method }) => ({ json: method === "GET" ? payment() : { cancellation: cancellation("FAILED") } })), ["rejected", 1]);
  // 대기 금액이 cancelled 에 들어 있든 아니든 잔액을 줄이지 않는다.
  for (const cancelled of [0, 1000]) {
    const waiting = { json: payment({ cancellations: [cancellation("REQUESTED")] }, cancelled) };
    assert.deepEqual(await kind(() => waiting), ["unknown", 0]);
    const seen = await client(() => waiting).portone.paymentByOrderId(ORDER);
    assert.equal(seen.ok && seen.data.balanceAmount, 3900);
  }
  assert.deepEqual(await kind(() => "down"), ["unknown", 0]);
  assert.deepEqual(await kind(({ method }) => (method === "GET" ? { json: payment() } : error(409, "CANCELLABLE_AMOUNT_CONSISTENCY_BROKEN"))), ["rejected", 1]);
});

/** 결제 서비스 전체를 포트원 클라이언트로 돌린다. 포트원 쪽은 결제 하나하나의 상태만 흉내 낸다. */
function service() {
  const env = setup();
  const payments = new Map<string, Record<string, unknown>>();
  /** lookups: 앞으로 실패할 결제 조회 수. */
  const next: { charge?: "lost" | "down" | "declined"; cancel?: "REQUESTED"; lookups?: number } = {};
  const sent: string[] = [];
  const removed: string[] = [];
  const { portone } = client(({ method, url, body }) => {
    const [, kind, id, action] = url.pathname.split("/");
    if (kind === "billing-keys") {
      if (method === "DELETE") removed.push(id);
      const status = removed.includes(id) ? "DELETED" : "ISSUED";
      return { json: method === "DELETE" ? { deletedAt: "x" } : issued({ billingKey: id, status, ...(id.startsWith("stranger") ? { customer: { id: "someone-else" } } : {}) }) };
    }
    if (method === "GET" && next.lookups) {
      next.lookups -= 1;
      return error(500, "INTERNAL");
    }
    if (method === "GET") return payments.has(id) ? { json: payments.get(id) } : missing;
    const total = (body.amount as { total?: number }).total ?? 3900;
    if (action === "cancel") {
      const status = next.cancel ?? "SUCCEEDED";
      const entry = { ...cancellation(status, Number(body.amount)), cancelledAt: env.now().toISOString() };
      const done = status === "SUCCEEDED" ? Number(body.amount) : 0;
      payments.set(id, { ...payments.get(id), cancellations: [entry], amount: { total: 3900, cancelled: done }, ...(done ? { status: done === 3900 ? "CANCELLED" : "PARTIAL_CANCELLED" } : {}) });
      return { json: { cancellation: entry } };
    }
    sent.push(id);
    const mode = next.charge;
    delete next.charge;
    if (mode === "down") return "down";
    const status = mode === "declined" ? "FAILED" : "PAID";
    payments.set(id, payment({ id, status, paidAt: env.now().toISOString(), amount: { total, cancelled: 0 } }));
    if (mode === "declined") return error(502, "PG_PROVIDER", { pgCode: "-1", pgMessage: "거절" });
    return mode === "lost" ? "down" : { json: { payment: {} } };
  });
  const deps = { ...env.deps, toss: portone };
  return { ...env, deps, service: createBillingService(deps), remote: payments, next, sent, removed };
}
async function trialEnded() {
  const env = service();
  assert.deepEqual(await subscribe(env), { ok: true, status: "trialing" });
  env.advance(TRIAL_DAYS);
  return env;
}

test("가입하고 체험이 끝나면 청구하고, 거절은 실패 횟수에 넣는다", async () => {
  const env = await trialEnded();
  assert.equal(env.row().cardLabel, "카카오페이");
  env.next.charge = "declined";
  assert.equal((await env.service.runDue()).failed, 1);
  assert.deepEqual([env.row().status, env.row().failedCount], ["past_due", 1]);
  env.advance(1);
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.payment("pro_order_0002").paymentKey, "pro_order_0002");
});

test("응답을 잃어도 바로 조회해 승인을 반영한다", async () => {
  const env = await trialEnded();
  env.next.charge = "lost";
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.sent.length, 1);
});

test("결과를 모르는 청구는 다음 날 다시 보내지 않고 조회로 정한다", async () => {
  const late = await trialEnded();
  late.next.charge = "down";
  assert.equal((await late.service.runDue()).unknown, 1);
  // 뒤늦게 승인된 것이 보인다.
  late.remote.set("pro_order_0001", payment({ id: "pro_order_0001" }));
  late.advance(1);
  assert.equal((await late.service.runDue()).paid, 1);
  assert.deepEqual(late.sent, ["pro_order_0001"]);

  const never = await trialEnded();
  never.next.charge = "down";
  await never.service.runDue();
  assert.equal((await never.service.runDue()).unknown, 1, "방금 보낸 청구는 없다는 답을 믿지 않는다");
  never.advance(1);
  assert.equal((await never.service.runDue()).retry, 1);
  assert.deepEqual([never.row().pendingOrderId, never.row().failedCount], [null, 0]);
  assert.equal((await never.service.runDue()).paid, 1);
  assert.deepEqual(never.sent, ["pro_order_0001", "pro_order_0002"]);

  const stuck = await trialEnded();
  stuck.next.charge = "down";
  await stuck.service.runDue();
  stuck.remote.set("pro_order_0001", payment({ id: "pro_order_0001", status: "PAY_PENDING" }));
  stuck.advance(2);
  assert.equal((await stuck.service.runDue()).unknown, 1);
  assert.deepEqual(stuck.sent, ["pro_order_0001"]);
});

test("재가입 즉시 청구의 결과가 끝내 없으면 카드를 지우고 다시 등록할 수 있다", async () => {
  const env = await paidEnv();
  env.toss.idempotentCharge = false;
  await env.service.cancel("user-1");
  env.advance(40);
  await env.service.runDue();
  env.next.charge = "down";
  assert.deepEqual(await subscribe(env), { ok: false, reason: "pending" });
  env.advance(1);
  await env.service.runDue();
  assert.deepEqual([env.row().billingKey, env.row().pendingOrderId, env.profile.tier], [null, null, "free"]);
  assert.ok((await env.service.prepare({ ...account, tier: "free" }, "month")).ok);
});

test("승인 금액이 기록과 다르면 Pro 로 반영하지 않고 주문을 붙잡아 둔다", async () => {
  const env = await trialEnded();
  env.next.charge = "down";
  await env.service.runDue();
  env.remote.set("pro_order_0001", payment({ id: "pro_order_0001", amount: { total: 100, cancelled: 0 } }));
  env.advance(1);
  assert.equal((await env.service.runDue()).unknown, 1);
  assert.deepEqual([env.row().pendingOrderId, env.payment().status], ["pro_order_0001", "pending"]);
  assert.equal(env.sent.length, 1);
});

test("환불 명령은 부분 취소를 기록하고, 대기 중인 취소는 기록하지 않는다", async () => {
  const run = async (env: ReturnType<typeof service>, ...args: string[]) => {
    const parsed = parseRefundArgs(["pro_order_0001", "--env", "x", ...args, "--execute"]);
    assert.ok(parsed.ok);
    const lines: string[] = [];
    return { code: await runRefund(env.deps, parsed.options, (line) => lines.push(line)), text: lines.join("\n") };
  };
  const env = await trialEnded();
  await env.service.runDue();
  assert.equal((await run(env, "--used", "--keep-pro")).code, 0);
  assert.ok(env.payment().refundedAmount > 0 && env.payment().refundedAmount < 3900);
  assert.deepEqual([...env.refunds.keys()], ["cancel-1"]);
  assert.equal(env.row().status, "active");

  const waiting = await trialEnded();
  await waiting.service.runDue();
  waiting.next.cancel = "REQUESTED";
  const result = await run(waiting, "--unused");
  assert.equal(result.code, 1);
  assert.match(result.text, /아직 취소되지 않았어요/);
  assert.deepEqual([waiting.payment().refundedAmount, waiting.row().status], [0, "active"]);
});

const keys = { PORTONE_STORE_ID: "store-1", PORTONE_CHANNEL_KEY: "channel-1", PORTONE_API_SECRET: "api-secret", PORTONE_WEBHOOK_SECRET: "whsec_x" };

test("키가 하나라도 있으면 포트원이고, 일부만 있으면 결제를 닫는다", async () => {
  assert.equal(usesPortone({ TOSS_SECRET_KEY: "test_sk_x", PORTONE_TEST: "1" }), false);
  for (const key of Object.keys(keys)) {
    assert.equal(usesPortone({ [key]: "x" }), true);
    assert.equal(portoneConfigFromEnv({ ...keys, [key]: "" }), null);
  }
  const saved = { ...process.env };
  for (const key of ["TOSS_SECRET_KEY", "CRON_SECRET", "PORTONE_TEST", ...Object.keys(keys)]) delete process.env[key];
  try {
    Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1", SUPABASE_SERVICE_ROLE_KEY: "x" });
    const run = () => runCron(new Request("https://app.test/api/cron/billing"));
    assert.deepEqual(await (await run()).json(), { skipped: "not_configured" });
    process.env.TOSS_SECRET_KEY = "test_sk_x";
    assert.equal(billingDepsFromEnv()?.toss.idempotentCharge, undefined);
    process.env.PORTONE_API_SECRET = "x";
    assert.equal(billingDepsFromEnv(), null);
    delete process.env.TOSS_SECRET_KEY;
    assert.equal((await run()).status, 503);
    Object.assign(process.env, keys);
    assert.equal(billingDepsFromEnv()?.toss.idempotentCharge, false);
  } finally {
    process.env = saved;
  }
});

test("운영에 테스트 표시가 있거나 개발에 없으면 카드 등록을 막는다", () => {
  const live = { ...keys, CRON_SECRET: "cron" };
  assert.equal(billingSetupProblem(live, true), null);
  assert.match(billingSetupProblem({ ...live, PORTONE_TEST: "1" }, true) ?? "", /PORTONE_TEST/);
  assert.match(billingSetupProblem({ ...live, CRON_SECRET: "" }, true) ?? "", /CRON_SECRET/);
  assert.match(billingSetupProblem(live, false) ?? "", /PORTONE_TEST=1/);
  assert.equal(billingSetupProblem({ ...keys, PORTONE_TEST: "1" }, false), null);
  const partial = billingSetupProblem({ ...live, PORTONE_CHANNEL_KEY: "" }, true) ?? "";
  assert.match(partial, /PORTONE_CHANNEL_KEY/);
  assert.doesNotMatch(partial, /api-secret|whsec_/);
});

test("결제창 값에는 비밀값이 없고, 키가 모자라면 주지 않는다", () => {
  const card = { customerKey: CUSTOMER, customerEmail: null, returnUrl: "https://app.test/return" };
  assert.equal(portoneWindow(card, null), undefined);
  const window = portoneWindow(card, portoneConfigFromEnv(keys))!;
  assert.match(window.issueId, /^card[0-9a-f]{32}$/);
  assert.deepEqual({ ...window, issueId: "" }, {
    storeId: "store-1", channelKey: "channel-1", billingKeyMethod: "EASY_PAY", issueId: "", issueName: "Dayflow Pro",
    customer: { customerId: CUSTOMER }, redirectUrl: "https://app.test/return", windowType: { pc: "IFRAME", mobile: "REDIRECTION" },
  });
  assert.doesNotMatch(JSON.stringify(window), /api-secret|whsec_/);
});

test("카카오 도메인의 영수증만 연다", () => {
  assert.equal(safeReceiptUrl("https://pg-web.kakao.com/r"), "https://pg-web.kakao.com/r");
  assert.equal(safeReceiptUrl("https://kakao.com.evil.test/r"), null);
  assert.equal(safeReceiptUrl("http://kakaopay.com/r"), null);
});

test("승인 응답을 받았는데 조회가 실패하면 시간이 남는 동안만 다시 조회한다", async () => {
  const run = async (fails: number, timeoutMs: number, extra = {}) => {
    let left = fails;
    const { portone, calls } = client(({ method }) => {
      if (method === "POST") return { json: { payment: {} } };
      left -= 1;
      return left >= 0 ? error(500, "INTERNAL") : { json: payment() };
    }, extra);
    const result = await portone.chargeBillingKey(charge, { timeoutMs });
    return [result.ok, calls.filter((call) => call.method === "GET").length, calls.length];
  };
  assert.deepEqual(await run(2, 15_000), [true, 3, 4]);
  assert.deepEqual(await run(9, 15_000), [false, 3, 4]);
  // 기다리면 호출부의 시간을 넘긴다.
  assert.deepEqual(await run(1, 1_000, { lookupDelayMs: 60_000 }), [false, 1, 2]);
});

/** 체험을 이미 쓰고 해지한 뒤 기간까지 끝난 사람. 다시 가입하면 바로 청구한다. */
async function lapsed() {
  const env = await trialEnded();
  await env.service.runDue();
  await env.service.cancel("user-1");
  env.advance(40);
  await env.service.runDue();
  return env;
}

test("결과를 모르는 재가입 청구는 승인 웹훅이 오면 조회로 마무리하고 다시 청구하지 않는다", async () => {
  const env = await lapsed();
  env.next.lookups = 3;
  assert.deepEqual(await subscribe(env), { ok: false, reason: "pending" });
  const order = env.row().pendingOrderId!;
  assert.equal(env.profile.tier, "free");

  env.next.lookups = 1;
  assert.deepEqual(await reconcilePortoneOrder(env.deps, order), { kind: "pending" });
  assert.equal((await reconcilePortoneOrder(env.deps, order)).kind, "unchanged");
  assert.deepEqual([env.row().status, env.row().pendingOrderId, env.payment(order).status, env.profile.tier], ["active", null, "done", "pro"]);
  const { currentPeriodEnd } = env.row();
  assert.equal((await reconcilePortoneOrder(env.deps, order)).kind, "unchanged");
  assert.equal(env.row().currentPeriodEnd, currentPeriodEnd);
  assert.equal(env.sent.filter((id) => id === order).length, 1);
});

test("청구를 다시 보내는 토스에서는 웹훅이 결과를 모르는 주문을 건드리지 않는다", async () => {
  const env = setup();
  await subscribe(env);
  env.advance(TRIAL_DAYS);
  env.next.charge = "lost";
  await env.service.runDue();
  await env.service.settlePending("pro_order_0001");
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
  assert.equal(env.charges.length, 1);
});

test("지난 결제의 취소가 대기 중이면 다음 기간을 청구하지 않고, 끝나면 환불로 처리한다", async () => {
  const env = await trialEnded();
  await env.service.runDue();
  env.advance(32);
  const wait = (status: string, cancelled: number) => env.remote.set("pro_order_0001", payment({
    id: "pro_order_0001", status: cancelled ? "CANCELLED" : "PAID",
    cancellations: [{ ...cancellation(status, 3900), cancelledAt: new Date(env.now().getTime() - 5 * 86_400_000).toISOString() }],
  }, cancelled));
  wait("REQUESTED", 0);
  assert.equal((await env.service.runDue()).retry, 1);
  assert.deepEqual([env.sent.length, env.row().status, env.payment().refundedAmount], [1, "active", 0]);
  wait("SUCCEEDED", 3900);
  assert.equal((await env.service.runDue()).expired, 1);
  assert.deepEqual([env.sent.length, env.row().status], [1, "expired"]);

  const failed = await trialEnded();
  await failed.service.runDue();
  failed.advance(32);
  failed.remote.set("pro_order_0001", payment({ id: "pro_order_0001", cancellations: [cancellation("FAILED", 3900)] }));
  assert.equal((await failed.service.runDue()).paid, 1);
});

/** 토스로 쓰던 DB 에 포트원 키를 넣은 상태로 바꾼다. */
function switchToPortone(toss: ReturnType<typeof setup>) {
  const env = service();
  env.rows.set("user-1", toss.row());
  for (const [id, entry] of toss.payments) env.payments.set(id, entry);
  env.advance((toss.now().getTime() - env.now().getTime()) / 86_400_000);
  // 주문번호가 토스 때의 것과 겹치지 않게 한다.
  let orders = 100;
  env.deps.newOrderId = () => `pro_order_${++orders}`;
  return env;
}

test("토스로 보낸 결과 모를 주문은 포트원에 없다는 답으로 놓지 않는다", async () => {
  const toss = setup();
  await subscribe(toss);
  toss.advance(TRIAL_DAYS);
  toss.next.charge = "lost";
  await toss.service.runDue();
  const env = switchToPortone(toss);
  env.advance(1);
  for (let day = 0; day < 5; day += 1) {
    await env.service.runDue();
    assert.deepEqual([env.row().pendingOrderId, env.payment().status, env.sent.length], ["pro_order_0001", "pending", 0]);
    env.advance(1);
  }
  // 해지를 예약해도 같다.
  await env.service.cancel("user-1");
  env.advance(1);
  await env.service.runDue();
  assert.equal(env.row().pendingOrderId, "pro_order_0001");
});

test("토스 구독은 포트원으로 청구하지 않고, 결제 수단을 카카오페이로 바꾸면 이어서 청구한다", async () => {
  const env = switchToPortone(await paidEnv());
  env.advance(32);
  const tossKey = env.row().billingKey!;
  assert.equal((await env.service.runDue()).retry, 1);
  assert.deepEqual([env.sent.length, env.row().status, env.row().failedCount], [0, "active", 0]);

  const prepared = await env.service.prepareCardChange("user-1");
  assert.ok(prepared.ok);
  assert.deepEqual(await env.service.changeCard("user-1", { authKey: "kakao-1", customerKey: CUSTOMER, ticket: prepared.ticket }), { ok: true });
  // 토스 빌링키를 포트원에 보내지 않는다.
  assert.ok(!env.removed.includes(tossKey));
  assert.equal((await env.service.runDue()).paid, 1);
  assert.equal(env.sent.length, 1);
});

test("다른 결제사의 지난 결제가 전액 환불로 기록돼 있으면 청구하지 않는다", async () => {
  const env = switchToPortone(await paidEnv());
  env.advance(32);
  env.rows.set("user-1", { ...env.row(), billingKey: "kakao-1", cardLabel: "카카오페이" });
  env.payments.set("pro_order_0001", { ...env.payment(), refundedAmount: 3900, refundedAt: env.now().toISOString() });
  await env.service.runDue();
  assert.equal(env.sent.length, 0);
});

test("포트원 구독은 토스로 되돌려도 토스에 청구하지 않는다", async () => {
  const env = await trialEnded();
  const result = await createBillingService({ ...env.deps, toss: env.toss }).runDue();
  assert.deepEqual([result.retry, env.charges.length, env.row().status], [1, 0, "trialing"]);
});

test("등록을 받지 않고 끝내면 방금 발급된 본인 키만 지우고, 저장된 키는 지우지 않는다", async () => {
  const env = service();
  const prepared = await env.service.prepare(account, "month");
  assert.ok(prepared.ok);
  const confirm = (authKey: string, ticket: string | null = prepared.ticket) =>
    env.service.confirm(account, { authKey, customerKey: CUSTOMER, billing: "month", ticket });
  assert.ok((await confirm("first")).ok);
  // 같은 주소를 다시 열었다.
  assert.deepEqual(await confirm("first"), { ok: false, reason: "already_subscribed" });
  assert.deepEqual(env.removed, []);
  assert.deepEqual(await confirm("second"), { ok: false, reason: "already_subscribed" });
  assert.deepEqual(await confirm("stranger"), { ok: false, reason: "already_subscribed" });
  assert.deepEqual(env.removed, ["second"]);

  const change = await env.service.prepareCardChange("user-1");
  assert.ok(change.ok);
  const changeCard = (authKey: string) => env.service.changeCard("user-1", { authKey, customerKey: CUSTOMER, ticket: change.ticket });
  assert.deepEqual(await changeCard("third"), { ok: true });
  assert.deepEqual(await changeCard("third"), { ok: false, reason: "already_changed" });
  assert.deepEqual(env.removed, ["second", "first"]);
  assert.deepEqual(await changeCard("fourth"), { ok: false, reason: "already_changed" });
  assert.deepEqual([env.removed, env.row().billingKey], [["second", "first", "fourth"], "third"]);

  env.advance(TRIAL_DAYS);
  env.next.charge = "down";
  await env.service.runDue();
  const current = { authKey: "fifth", customerKey: CUSTOMER, ticket: change.ticket };
  assert.equal((await env.service.changeCard("user-1", current)).ok, false);
  assert.equal(env.removed.join(), "second,first,fourth,fifth");

  const closed = service();
  const first = await closed.service.prepare(account, "month");
  assert.ok(first.ok);
  await closed.service.confirm(account, { authKey: "a", customerKey: CUSTOMER, billing: "month", ticket: first.ticket });
  await closed.service.cancel("user-1");
  assert.deepEqual(await closed.service.confirm(account, { authKey: "b", customerKey: CUSTOMER, billing: "month", ticket: first.ticket }), { ok: false, reason: "registration_closed" });
  assert.deepEqual(closed.removed, ["a", "b"]);
});
