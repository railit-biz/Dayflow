import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { PORTONE_KEYS } from "@/lib/billing/portone";
import { createPortoneWebhookHandler, type PortoneWebhookDeps } from "@/lib/billing/portone-webhook";
import { reconcileOrder } from "@/lib/billing/reconcile";
import { MAX_BODY_BYTES, toWebhookOutcome, type ReconcileOutcome } from "@/lib/billing/toss-webhook";
import { POST } from "../../app/api/webhooks/portone/route";
import { paidEnv } from "./billing-fake";

const KEY = Buffer.from("fake-webhook-secret-for-tests-01");
const SECRET = `whsec_${KEY.toString("base64")}`;
const NOW = new Date("2026-12-29T03:00:00Z");
const SENT_AT = String(NOW.getTime() / 1000);
const ID = "msg_0001";
const ORDER = "pro_order_0001";

const sign = (body: string | Buffer, { time = SENT_AT, id = ID, key = KEY as Buffer | string } = {}) =>
  "v1," + createHmac("sha256", key).update(`${id}.${time}.`).update(body).digest("base64");

const event = (type: string, data: unknown = { paymentId: ORDER, storeId: "store-1", transactionId: "tx-1" }) =>
  JSON.stringify({ type, timestamp: "2026-12-29T02:59:59.000Z", data });
const CANCELLED = event("Transaction.Cancelled");

function request(body: string | Buffer, { time = SENT_AT, id = ID, signature = sign(body, { time, id }) } = {}) {
  return new Request("https://dayflow.invalid/api/webhooks/portone", {
    method: "POST",
    body: new Uint8Array(Buffer.from(body)),
    headers: { "webhook-id": id, "webhook-timestamp": time, "webhook-signature": signature },
  });
}

function setup(outcome: ReconcileOutcome = { kind: "applied" }, deps: Partial<PortoneWebhookDeps> = {}) {
  const orders: string[] = [];
  const handle = createPortoneWebhookHandler({
    secret: () => SECRET,
    now: () => NOW,
    reconcile: async (orderId) => {
      orders.push(orderId);
      return outcome;
    },
    ...deps,
  });
  return { handle, orders };
}

function captureLogs(t: test.TestContext) {
  const lines: string[] = [];
  for (const level of ["log", "info", "warn", "error"] as const) {
    t.mock.method(console, level, (...args: unknown[]) => { lines.push(`${level} ${args.map(String).join(" ")}`); });
  }
  return lines;
}

test("승인·부분 취소·전체 취소는 paymentId 를 주문번호로 넘겨 다시 맞춘다", async () => {
  for (const type of ["Transaction.Paid", "Transaction.PartialCancelled", "Transaction.Cancelled"]) {
    const { handle, orders } = setup();
    assert.equal((await handle(request(event(type)))).status, 200, type);
    assert.deepEqual(orders, [ORDER]);
  }
});

test("Standard Webhooks 공식 라이브러리의 시험값과 서명이 같다", async () => {
  const { handle } = setup(undefined, {
    secret: () => "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw",
    now: () => new Date(1_614_265_330_000),
  });
  const res = await handle(request('{"test": 2432232314}', {
    id: "msg_p5jXN8AQM9LWM0D4loKWxJek", time: "1614265330", signature: "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
  }));
  // 서명은 통과하고, type 이 없어 그다음 단계에서 멈춘다.
  assert.deepEqual([res.status, await res.json()], [400, { error: "invalid_event" }]);
});

test("본문·아이디·시각·키가 하나라도 다르거나 서명이 없으면 401", async () => {
  const { handle, orders } = setup();
  const good = sign(CANCELLED);
  for (const req of [
    request(CANCELLED + " ", { signature: good }),
    request(CANCELLED, { id: "msg_0002", signature: good }),
    request(CANCELLED, { time: String(Number(SENT_AT) + 1), signature: good }),
    request(CANCELLED, { signature: sign(CANCELLED, { key: "other" }) }),
    // 시크릿을 base64 로 풀지 않고 쓴 서명
    request(CANCELLED, { signature: sign(CANCELLED, { key: SECRET }) }),
    request(CANCELLED, { id: "" }),
    request(CANCELLED, { time: "" }),
    ...["", "v1,", "v1,%%%", "v1,YWJj", good.slice(3), good.replace("v1,", "v2,"), good.replace("v1,", "v1a,"), good.slice(0, -4), `${good}AAAA`]
      .map((signature) => request(CANCELLED, { signature })),
  ]) assert.equal((await handle(req)).status, 401);
  assert.deepEqual(orders, []);
});

test("시크릿을 교체하는 동안 온 여러 서명 중 하나만 맞아도 통과한다", async () => {
  const { handle } = setup();
  const good = sign(CANCELLED);
  const other = sign(CANCELLED, { key: "other" });
  for (const signature of [`${good} ${other}`, `${other} ${good}`, `v1a,abc  ${good}`]) {
    assert.equal((await handle(request(CANCELLED, { signature }))).status, 200, signature);
  }
  assert.equal((await handle(request(CANCELLED, { signature: `${other} ${other}` }))).status, 401);
});

test("문자열로 바꾸면 사라지는 BOM 도 받은 바이트 그대로 검증한다", async () => {
  const body = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(CANCELLED)]);
  assert.equal((await setup().handle(request(body))).status, 200);
});

test("발송 시각은 5분까지 허용하고, 초 단위 숫자가 아니면 거부한다", async (t) => {
  captureLogs(t);
  const { handle, orders } = setup();
  const sent = Number(SENT_AT);
  for (const [time, status] of [
    [sent - 300, 200], [sent + 300, 200], [sent - 301, 401], [sent + 301, 401],
    [sent * 1000, 401], [NOW.toISOString(), 401], [`${sent}.0`, 401], [`0x${sent.toString(16)}`, 401],
  ] as const) assert.equal((await handle(request(CANCELLED, { time: String(time) }))).status, status, String(time));
  assert.equal(orders.length, 2);
});

test("시크릿이 없거나 형식이 틀리면, 빈 키로 만든 서명이 와도 503", async (t) => {
  captureLogs(t);
  for (const secret of [undefined, "", "whsec_", "whsec_=", "whsec_A", "whsec_한글"]) {
    const { handle, orders } = setup(undefined, { secret: () => secret });
    assert.equal((await handle(request(CANCELLED, { signature: sign(CANCELLED, { key: "" }) }))).status, 503, secret);
    assert.deepEqual(orders, []);
  }
});

test("본문이 상한을 넘으면 413", async () => {
  const { handle } = setup();
  assert.equal((await handle(request("a".repeat(MAX_BODY_BYTES + 1)))).status, 413);
  assert.equal((await handle(request("a".repeat(MAX_BODY_BYTES)))).status, 400);
});

test("서명이 맞아도 읽을 수 없는 본문은 400. type 이 없는 옛 버전도 조용히 넘기지 않는다", async (t) => {
  const lines = captureLogs(t);
  const { handle, orders } = setup();
  for (const body of ["{", "", "null", "[]", event("Transaction.Cancelled", null), event("Transaction.Cancelled", {}),
    event("Transaction.Cancelled", { paymentId: 1 }), event("Transaction.Cancelled", { paymentId: "" })]) {
    assert.equal((await handle(request(body))).status, 400, body);
  }
  assert.deepEqual(lines, []);
  assert.equal((await handle(request(JSON.stringify({ payment_id: ORDER, status: "Cancelled" })))).status, 400);
  assert.match(lines[0], /2024-04-25/);
  assert.deepEqual(orders, []);
});

test("다시 받아도 결과가 같으면 200, 나아질 수 있으면 503", async (t) => {
  const lines = captureLogs(t);
  for (const [kind, status] of [
    ["unknown_order", 200], ["unchanged", 200], ["applied", 200], ["pending", 503], ["unavailable", 503],
  ] as const) assert.equal((await setup({ kind }).handle(request(CANCELLED))).status, status, kind);
  assert.deepEqual(lines, []);
  assert.equal((await setup({ kind: "mismatch", reason: "amount" }).handle(request(CANCELLED))).status, 200);
  assert.match(lines[0], /^error .*pro_order_0001.*amount/);
});

test("반영 중 예외나 시간 초과는 503 이고 오류 문구를 로그에 남기지 않는다", async (t) => {
  const lines = captureLogs(t);
  const broken = setup(undefined, { reconcile: async () => { throw new Error("secret-value"); } });
  assert.equal((await broken.handle(request(CANCELLED))).status, 503);
  const slow = setup(undefined, { timeoutMs: 10, reconcile: () => new Promise(() => undefined) });
  assert.equal((await slow.handle(request(CANCELLED))).status, 503);
  assert.equal(lines.length, 2);
  assert.doesNotMatch(lines.join(), /secret-value/);
});

test("BillingKey.Deleted 는 빌링키 없이 기록만 하고, 쓰지 않거나 모르는 종류는 200 으로 무시한다", async (t) => {
  const lines = captureLogs(t);
  const { handle, orders } = setup();
  assert.equal((await handle(request(event("BillingKey.Deleted", { storeId: "store-1", billingKey: "billing-key-value" })))).status, 200);
  assert.equal(lines.length, 1);
  assert.doesNotMatch(lines[0], /billing-key-value/);
  for (const type of ["BillingKey.Issued", "Transaction.Ready", "Transaction.Failed", "Transaction.CancelPending", "Something.New"]) {
    assert.equal((await handle(request(event(type)))).status, 200, type);
  }
  assert.equal(lines.length, 1);
  assert.deepEqual(orders, []);
});

test("콘솔에서 전액 취소하면 본문이 아니라 조회한 내용으로 환불을 기록하고 Pro 를 끝낸다", async () => {
  const env = await paidEnv();
  const { handle } = setup(undefined, { reconcile: async (orderId) => toWebhookOutcome(await reconcileOrder(env.deps, orderId)) });
  // 아직 취소되지 않았으면 취소 웹훅이 와도 바꾸지 않는다.
  assert.equal((await handle(request(CANCELLED))).status, 200);
  assert.equal(env.profile.tier, "pro");

  env.cancelRemote(ORDER);
  env.next.lookup = "down";
  assert.equal((await handle(request(CANCELLED))).status, 503);
  delete env.next.lookup;
  for (let i = 0; i < 2; i += 1) assert.equal((await handle(request(CANCELLED))).status, 200);
  assert.equal(env.payment().refundedAmount, 3900);
  assert.equal(env.refunds.size, 1);
  assert.equal(env.profile.tier, "free");

  const other = event("Transaction.Cancelled", { paymentId: "someone-else" });
  assert.equal((await handle(request(other))).status, 200);
});

test("라우트는 포트원 키가 일부만 있거나 DB 설정이 없으면 외부 호출 없이 503 으로 답한다", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.error());
  const names = [...PORTONE_KEYS, "SUPABASE_SERVICE_ROLE_KEY"];
  const before = names.map((name) => process.env[name]);
  t.after(() => names.forEach((name, i) => {
    if (before[i] === undefined) delete process.env[name];
    else process.env[name] = before[i];
  }));
  for (const name of names) delete process.env[name];
  const time = String(Math.floor(Date.now() / 1000));

  assert.equal((await POST(request(CANCELLED, { time }))).status, 503);
  process.env.PORTONE_WEBHOOK_SECRET = SECRET;
  assert.equal((await POST(request(CANCELLED, { time, signature: "v1,x" }))).status, 503);
  Object.assign(process.env, { PORTONE_STORE_ID: "store-1", PORTONE_CHANNEL_KEY: "channel-1", PORTONE_API_SECRET: "secret" });
  assert.equal((await POST(request(CANCELLED, { time, signature: "v1,x" }))).status, 401);
  assert.equal((await POST(request(CANCELLED, { time }))).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});
