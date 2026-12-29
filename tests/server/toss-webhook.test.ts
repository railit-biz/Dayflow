import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  createTossWebhookHandler,
  MAX_BODY_BYTES,
  parseTransmissionTime,
  toWebhookOutcome,
  type ReconcileOutcome,
  type TossWebhookDeps,
} from "@/lib/billing/toss-webhook";
import { POST } from "../../app/api/webhooks/toss/route";

// 64자리 hex 처럼 생긴 가짜 키. hex 로 디코딩하지 않고 문자열 바이트 그대로 써야 통과한다.
const SECRET = "0123456789abcdef".repeat(4);
const NOW = new Date("2026-12-29T03:00:00Z");
const SENT_AT = "2026-12-29T12:00:00.123456";
const ORDER = "dayflow_order_0001";

const sign = (body: string | Buffer, time = SENT_AT, key = SECRET) =>
  "v1:" + createHmac("sha256", Buffer.from(key, "utf8")).update(body).update(":" + time).digest("base64");

const payment = (data: object = { orderId: ORDER, status: "CANCELED", totalAmount: 1 }) =>
  JSON.stringify({ eventType: "PAYMENT_STATUS_CHANGED", createdAt: SENT_AT, data });

function request(body: string | Buffer, { time = SENT_AT, signature = sign(body, time) }: { time?: string; signature?: string } = {}) {
  return new Request("https://dayflow.invalid/api/webhooks/toss", {
    method: "POST",
    body: new Uint8Array(Buffer.from(body)),
    headers: {
      "tosspayments-webhook-signature": signature,
      "tosspayments-webhook-transmission-time": time,
    },
  });
}

function setup(outcome: ReconcileOutcome = { kind: "applied" }, deps: Partial<TossWebhookDeps> = {}) {
  const orders: string[] = [];
  const handle = createTossWebhookHandler({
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

test("서명이 맞으면 주문번호만 넘겨 반영한다", async () => {
  const { handle, orders } = setup();
  const res = await handle(request(payment()));
  assert.equal(res.status, 200);
  assert.deepEqual(orders, [ORDER]);
});

test("본문·시각·키가 하나라도 다르거나 서명이 없으면 거부한다", async () => {
  const { handle, orders } = setup();
  const body = payment();
  for (const req of [
    request(body + " ", { signature: sign(body) }),
    request(body, { time: "2026-12-29T12:00:01", signature: sign(body) }),
    request(body, { signature: sign(body, SENT_AT, "f".repeat(64)) }),
    request(body, { signature: "" }),
    request(body, { time: "", signature: sign(body, "") }),
    request(body, { signature: sign(body).slice(3) }),
    request(body, { signature: sign(body).replace("v1:", "v2:") }),
  ]) assert.equal((await handle(req)).status, 401);
  assert.deepEqual(orders, []);
});

test("보안 키를 hex 로 디코딩해 만든 서명은 통과하지 않는다", async () => {
  const { handle } = setup();
  const body = payment();
  const digest = createHmac("sha256", Buffer.from(SECRET, "hex")).update(`${body}:${SENT_AT}`).digest("base64");
  assert.equal((await handle(request(body, { signature: `v1:${digest}` }))).status, 401);
});

test("여러 서명 중 하나만 맞아도 통과한다", async () => {
  const { handle } = setup();
  const body = payment();
  const good = sign(body);
  const other = sign(body, SENT_AT, "f".repeat(64));
  assert.equal(`${good},${other}`.length, 95); // 문서에 적힌 서명 2개의 길이
  for (const signature of [`${good},${other}`, `${other},${good}`, `${other}, ${good}`, `v1:%%%,${good}`]) {
    assert.equal((await handle(request(body, { signature }))).status, 200, signature);
  }
  assert.equal((await handle(request(body, { signature: `${other},${other}` }))).status, 401);
});

test("깨진 base64 와 길이가 다른 서명은 예외 없이 거부한다", async () => {
  const { handle } = setup();
  const body = payment();
  const good = sign(body);
  for (const signature of ["v1:", "v1:%%%", "v1:YWJj", ",,,", good.slice(0, -4), `${good}AAAA`, good.replace("v1:", "v1:!")]) {
    assert.equal((await handle(request(body, { signature }))).status, 401, signature);
  }
});

test("문자열로 바꾸면 사라지는 BOM 도 받은 바이트 그대로 검증한다", async () => {
  const { handle } = setup();
  const body = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(payment())]);
  assert.equal((await handle(request(body))).status, 200);
});

test("발송 시각은 5분까지 허용하고 넘으면 과거와 미래 모두 거부한다", async (t) => {
  captureLogs(t);
  const { handle, orders } = setup();
  for (const [time, status] of [
    ["2026-12-29T11:55:00", 200],
    ["2026-12-29T12:05:00", 200],
    ["2026-12-29T11:54:59.999", 401],
    ["2026-12-29T12:05:00.001", 401],
    ["1798513200000", 401],
    ["not-a-time", 401],
  ] as const) assert.equal((await handle(request(payment(), { time }))).status, status, time);
  assert.equal(orders.length, 2);
});

test("오프셋이 없는 시각은 KST, 있으면 그 오프셋으로 읽는다", async (t) => {
  captureLogs(t);
  for (const time of ["2026-12-29T12:00:00", "2026-12-29T12:00:00.000000", "2026-12-29T12:00:00+09:00", "2026-12-29T03:00:00Z"]) {
    assert.equal(parseTransmissionTime(time)?.toISOString(), NOW.toISOString(), time);
  }
  assert.equal(parseTransmissionTime("2026-02-30T12:00:00"), null);
  const { handle } = setup();
  // UTC 로 잘못 읽으면 통과하는 값
  assert.equal((await handle(request(payment(), { time: "2026-12-29T03:00:00" }))).status, 401);
});

test("비밀값이 없으면 503 으로 재전송을 요청한다", async () => {
  for (const secret of [undefined, ""]) {
    const { handle, orders } = setup(undefined, { secret: () => secret });
    assert.equal((await handle(request(payment()))).status, 503);
    assert.deepEqual(orders, []);
  }
});

test("본문이 상한을 넘으면 길이 헤더가 없어도 413", async () => {
  const { handle } = setup();
  const body = "a".repeat(MAX_BODY_BYTES + 1);
  assert.equal((await handle(request(body))).status, 413);
  const declared = request("{}");
  declared.headers.set("content-length", String(MAX_BODY_BYTES + 1));
  assert.equal((await handle(declared)).status, 413);
  assert.equal((await handle(request("a".repeat(MAX_BODY_BYTES)))).status, 400);
});

test("서명이 맞아도 JSON 객체가 아니거나 주문번호가 없으면 400", async () => {
  const { handle, orders } = setup();
  for (const body of ["{", "", "null", "[]", '"text"', payment({}), payment({ orderId: 1 }), payment({ orderId: "" }),
    JSON.stringify({ eventType: "PAYMENT_STATUS_CHANGED" })]) {
    assert.equal((await handle(request(body))).status, 400, body);
  }
  assert.deepEqual(orders, []);
});

test("다시 받아도 결과가 같으면 200, 나아질 수 있으면 503", async (t) => {
  const lines = captureLogs(t);
  for (const [kind, status] of [
    ["unknown_order", 200], ["unchanged", 200], ["applied", 200], ["pending", 503], ["unavailable", 503],
  ] as const) assert.equal((await setup({ kind }).handle(request(payment()))).status, status, kind);
  assert.deepEqual(lines, []);

  assert.equal((await setup({ kind: "mismatch", reason: "amount" }).handle(request(payment()))).status, 200);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^error .*dayflow_order_0001.*amount/);
});

test("반영 중 예외는 503 이고 오류 문구를 로그에 남기지 않는다", async (t) => {
  const lines = captureLogs(t);
  const { handle } = setup(undefined, { reconcile: async () => { throw new Error("payment_key=secret-value"); } });
  assert.equal((await handle(request(payment()))).status, 503);
  assert.equal(lines.length, 1);
  assert.doesNotMatch(lines[0], /secret-value/);
});

test("반영이 시간 안에 끝나지 않으면 기다리지 않고 503", async (t) => {
  captureLogs(t);
  const { handle } = setup(undefined, { timeoutMs: 10, reconcile: () => new Promise(() => undefined) });
  assert.equal((await handle(request(payment()))).status, 503);
});

test("실패한 웹훅의 재전송과 중복 수신을 매번 다시 확인한다", async () => {
  const results: ReconcileOutcome[] = [{ kind: "unavailable" }, { kind: "applied" }, { kind: "unchanged" }];
  let calls = 0;
  const { handle } = setup(undefined, { reconcile: async () => results[calls++] });
  const statuses: number[] = [];
  for (let i = 0; i < 3; i++) statuses.push((await handle(request(payment()))).status);
  assert.deepEqual(statuses, [503, 200, 200]);
  assert.equal(calls, 3);
});

test("BILLING_DELETED 는 빌링키 없이 기록만 하고 아무것도 바꾸지 않는다", async (t) => {
  const lines = captureLogs(t);
  const { handle, orders } = setup();
  const body = JSON.stringify({
    eventType: "BILLING_DELETED", createdAt: SENT_AT,
    data: { billingKey: "billing-key-value", reason: "reason-text", orderId: ORDER },
  });
  assert.equal((await handle(request(body))).status, 200);
  assert.deepEqual(orders, []);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /BILLING_DELETED/);
  assert.doesNotMatch(lines[0], /billing-key-value|reason-text/);
});

test("쓰지 않는 이벤트와 eventType 이 없는 이벤트는 200 으로 무시한다", async () => {
  const { handle, orders } = setup();
  for (const event of [{ eventType: "PAYMENT.DONE" }, { eventType: "CANCEL_STATUS_CHANGED" }, { status: "DONE", orderId: ORDER }]) {
    assert.equal((await handle(request(JSON.stringify(event)))).status, 200);
  }
  assert.deepEqual(orders, []);
});

test("라우트는 설정이나 취소 반영이 준비되지 않으면 외부 호출 없이 503 으로 답한다", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.error());
  for (const name of ["TOSS_WEBHOOK_SECRET", "TOSS_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[name];
  const time = new Date().toISOString();
  assert.equal((await POST(request(payment(), { time }))).status, 503);
  process.env.TOSS_WEBHOOK_SECRET = SECRET;
  assert.equal((await POST(request(payment(), { time, signature: "v1:x" }))).status, 401);
  assert.equal((await POST(request(payment(), { time }))).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});

test("환불 반영 결과 중 다시 하면 나아질 것만 재전송을 받는다", () => {
  for (const kind of ["toss_unavailable", "charge_in_progress", "apply_failed", "store_error"]) {
    assert.deepEqual(toWebhookOutcome({ kind } as Parameters<typeof toWebhookOutcome>[0]), { kind: "unavailable" });
  }
  assert.deepEqual(toWebhookOutcome({ kind: "payment_pending" }), { kind: "pending" });
  assert.equal(toWebhookOutcome({ kind: "unknown_order" }).kind, "unknown_order");
  assert.equal(toWebhookOutcome({ kind: "mismatch", reason: "amount" }).kind, "mismatch");
  assert.equal(toWebhookOutcome({ kind: "applied", refundedAmount: 100, full: true, pro: "ended" }).kind, "applied");
});
