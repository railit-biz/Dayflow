import "server-only";
import { randomUUID } from "node:crypto";
import type { TossCallOptions, TossCancel, TossClient, TossPayment, TossResult } from "./toss";
// 포트원 V2 + 카카오페이 정기결제를 결제 흐름이 쓰는 모양(TossClient)으로 맞춘다. 문서: https://developers.portone.io/api/rest-v2
//
// 토스와 다른 점
// - 빌링키는 브라우저(결제창)에서 이미 발급돼 온다. 누구나 주소에 넣을 수 있는 값이라 조회로 확인한 뒤에만 받는다.
// - 결제 번호(paymentId)를 우리가 정한다. 주문번호를 그대로 쓰므로 paymentKey 도 주문번호다.
// - 청구 응답에 금액과 상태가 없어 성공해도 조회로 확인한다.
// - 멱등키를 3시간만 보관한다. 청구 작업은 하루 한 번이라 idempotentCharge 를 false 로 두고 다시 보내지 않는다.

const API = "https://api.portone.io";
/** 문서 권장값(60초 이상)보다 조금 길게 기다린다. */
const TIMEOUT_MS = 65_000;
/** 청구 결과를 바로 확인하는 조회. service.ts 의 실행 시간 계산에 맞춘다. */
const LOOKUP_MS = 4_000;
/** 승인 응답을 받고도 조회로 확인하지 못했을 때 더 조회하는 횟수와 간격. */
const LOOKUP_RETRIES = 2;
const LOOKUP_DELAY_MS = 1_000;

/** 네 값이 모두 있어야 결제를 연다. */
export const PORTONE_KEYS = ["PORTONE_STORE_ID", "PORTONE_CHANNEL_KEY", "PORTONE_API_SECRET", "PORTONE_WEBHOOK_SECRET"] as const;

type Env = Readonly<Record<string, string | undefined>>;

export interface PortoneConfig {
  storeId: string;
  channelKey: string;
  apiSecret: string;
  webhookSecret: string;
  /** 테스트 채널을 쓰는지. 빌링키의 채널 종류가 이와 다르면 받지 않는다. */
  test: boolean;
}

/** 키가 하나라도 있으면 포트원을 쓰려는 것이다. 토스 키가 함께 있어도 포트원이 먼저다. */
export function usesPortone(env: Env = process.env): boolean {
  return PORTONE_KEYS.some((key) => !!env[key]);
}

export function portoneConfigFromEnv(env: Env = process.env): PortoneConfig | null {
  const [storeId, channelKey, apiSecret, webhookSecret] = PORTONE_KEYS.map((key) => env[key]);
  return storeId && channelKey && apiSecret && webhookSecret
    ? { storeId, channelKey, apiSecret, webhookSecret, test: env.PORTONE_TEST === "1" }
    : null;
}

/** 브라우저의 PortOne.requestIssueBillingKey 에 그대로 넘기는 값. 비밀값은 없다. */
export interface PortoneWindow {
  storeId: string;
  channelKey: string;
  billingKeyMethod: "EASY_PAY";
  issueId: string;
  issueName: string;
  customer: { customerId: string; email?: string };
  redirectUrl: string;
  /** 카카오페이는 PC 는 IFRAME, 모바일은 REDIRECTION 만 된다. */
  windowType: { pc: "IFRAME"; mobile: "REDIRECTION" };
}

/** 포트원을 쓰지 않거나 키가 모자라면 undefined. customerId 는 나중에 빌링키 주인을 확인하는 근거다. */
export function portoneWindow(
  card: { customerKey: string; customerEmail: string | null; returnUrl: string; issueId?: string },
  config: PortoneConfig | null = portoneConfigFromEnv(),
): PortoneWindow | undefined {
  if (!config) return undefined;
  return {
    storeId: config.storeId,
    channelKey: config.channelKey,
    billingKeyMethod: "EASY_PAY",
    issueId: card.issueId ?? "card" + randomUUID().replaceAll("-", ""),
    issueName: "Dayflow Pro",
    customer: { customerId: card.customerKey, ...(card.customerEmail ? { email: card.customerEmail } : {}) },
    redirectUrl: card.returnUrl,
    windowType: { pc: "IFRAME", mobile: "REDIRECTION" },
  };
}

type Body = Record<string, unknown>;
const isObject = (value: unknown): value is Body => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : []);

/** 우리 설정 문제. 요청이 처리되지 않았고 고객 탓도 아니다. classifyRejection 이 알아보게 이름을 붙인다. */
const MERCHANT_TYPES = new Set(["UNAUTHORIZED", "FORBIDDEN", "INVALID_REQUEST", "CHANNEL_NOT_FOUND"]);
/** 빌링키가 없어 결제를 시도하지도 못했다. */
const KEY_GONE_TYPES = new Set(["BILLING_KEY_NOT_FOUND", "BILLING_KEY_ALREADY_DELETED"]);

const STATUS: Record<string, string> = {
  PAID: "DONE", PARTIAL_CANCELLED: "PARTIAL_CANCELED", CANCELLED: "CANCELED", FAILED: "ABORTED", READY: "READY", PAY_PENDING: "IN_PROGRESS",
};

const APPROVED = new Set(["DONE", "PARTIAL_CANCELED", "CANCELED"]);

const unknown = (reason: string) => ({ ok: false, kind: "unknown", reason }) as const;
const rejected = (status: number, code: string, message = "") => ({ ok: false, kind: "rejected", status, code, message }) as const;

/** 카카오페이는 카드가 아니라 카카오페이머니일 수도 있다. 카드 이름을 알 때만 덧붙인다. */
function labelOf(methods: unknown): string {
  for (const method of list(methods)) {
    const inner = isObject(method.method) ? method.method : method;
    const name = isObject(inner.card) ? text(inner.card.name).trim() : "";
    if (name) return `카카오페이 · ${name.slice(0, 40)}`;
  }
  return "카카오페이";
}

function toPayment(json: Body, amount: Body): TossPayment {
  const total = Number(amount.total);
  const cancels = list(json.cancellations).map((cancel): TossCancel => ({
    cancelAmount: Number(cancel.totalAmount),
    cancelReason: text(cancel.reason),
    canceledAt: text(cancel.cancelledAt) || text(cancel.requestedAt),
    transactionKey: text(cancel.id),
    cancelStatus: cancel.status === "SUCCEEDED" ? "DONE" : text(cancel.status),
  }));
  // 대기 중인 취소가 amount.cancelled 에 드는지 문서에 없다. 대기 중이면 끝난 취소만 세어 환불로 기록하지 않는다.
  const waiting = cancels.some((cancel) => cancel.cancelStatus === "REQUESTED");
  const done = cancels.reduce((sum, cancel) => sum + (cancel.cancelStatus === "DONE" ? cancel.cancelAmount : 0), 0);
  return {
    paymentKey: text(json.id),
    orderId: text(json.id),
    status: STATUS[text(json.status)] ?? "UNKNOWN",
    totalAmount: total,
    balanceAmount: total - (waiting ? done : Number(amount.cancelled)),
    approvedAt: text(json.paidAt) || null,
    cancels,
    receipt: { url: text(json.receiptUrl) || null },
  };
}

export function createPortoneClient({
  storeId,
  channelKey,
  apiSecret,
  test,
  fetch: request = globalThis.fetch,
  timeoutMs = TIMEOUT_MS,
  lookupDelayMs = LOOKUP_DELAY_MS,
}: Omit<PortoneConfig, "webhookSecret"> & { fetch?: typeof globalThis.fetch; timeoutMs?: number; lookupDelayMs?: number }): TossClient {
  const path = (value: string) => encodeURIComponent(value);
  const query = `?${new URLSearchParams({ storeId })}`;

  /** 요청을 보내고 ok·거절·모름으로 나눈다. 거절은 포트원이 type 으로 분명히 답한 4xx 뿐이다. */
  async function call(
    method: "GET" | "POST" | "DELETE",
    url: string,
    { body, idempotencyKey, timeout = timeoutMs }: { body?: Body; idempotencyKey?: string; timeout?: number } = {},
  ): Promise<TossResult<Body>> {
    const headers: Record<string, string> = { Authorization: `PortOne ${apiSecret}` };
    if (body) headers["Content-Type"] = "application/json";
    // 규격이 따옴표까지 요구한다.
    if (idempotencyKey) headers["Idempotency-Key"] = `"${idempotencyKey}"`;
    let res: Response;
    try {
      res = await request(API + url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(Math.min(timeout, timeoutMs)),
        cache: "no-store",
      });
    } catch {
      return unknown("network");
    }
    const json: unknown = await res.json().catch(() => null);
    if (res.ok) return isObject(json) ? { ok: true, data: json } : unknown("invalid_body");
    const type = (isObject(json) && text(json.type)) || (res.status === 401 ? "UNAUTHORIZED" : "");
    if (!type || res.status >= 500 || type === "IDEMPOTENCY_OUTSTANDING_REQUEST") return unknown(type || `http_${res.status}`);
    return rejected(res.status, MERCHANT_TYPES.has(type) ? `PORTONE_${type}` : type, isObject(json) ? text(json.message) : "");
  }

  /** 결제 조회. failure 는 FAILED 일 때 결제사가 준 까닭이다. */
  async function find(paymentId: string, options?: TossCallOptions): Promise<TossResult<TossPayment & { failure: string }>> {
    const result = await call("GET", `/payments/${path(paymentId)}${query}`, { timeout: options?.timeoutMs });
    if (!result.ok) {
      return result.kind === "rejected" && result.code === "PAYMENT_NOT_FOUND" ? { ...result, code: "NOT_FOUND_PAYMENT" } : result;
    }
    const { data } = result;
    const amount = isObject(data.amount) ? data.amount : {};
    // 우리 상점의 그 결제가 아니거나 금액을 읽을 수 없으면 어떤 판단의 근거로도 쓰지 않는다.
    if (data.id !== paymentId || data.storeId !== storeId || data.currency !== "KRW" || !Number.isInteger(amount.total) || !Number.isInteger(amount.cancelled)) {
      return unknown("invalid_payment");
    }
    const failure = isObject(data.failure) ? data.failure : {};
    const reason = [failure.pgCode, failure.pgMessage ?? failure.reason].map(text).filter(Boolean).join(" ");
    return { ok: true, data: { ...toPayment(data, amount), failure: reason.slice(0, 300) } };
  }

  return {
    provider: "portone",
    idempotentCharge: false,

    /**
     * authKey 는 결제창이 준 빌링키다. 우리 상점·채널에서 이 고객이 발급한 키일 때만 받는다.
     * 한 번 지운 키는 DELETED 로 조회되므로 once 를 따로 보지 않아도 지운 키를 다시 받지 않는다.
     */
    async issueBillingKey(authKey, customerKey, options) {
      const result = await call("GET", `/billing-keys/${path(authKey)}${query}`, { timeout: options?.timeoutMs });
      if (!result.ok) return result;
      const { status, billingKey, storeId: store, channels, customer, methods } = result.data;
      if (billingKey !== authKey) return unknown("invalid_body");
      if (status !== "ISSUED") return rejected(409, status === "DELETED" ? "BILLING_KEY_ALREADY_DELETED" : "BILLING_KEY_NOT_ISSUED");
      const used = list(channels);
      const ours = store === storeId && used.length > 0
        && used.every((channel) => channel.key === channelKey && channel.type === (test ? "TEST" : "LIVE"));
      if (!ours) {
        console.error("[billing] 다른 상점이나 채널, 다른 모드(live·test)에서 발급한 빌링키를 거절했어요");
        return rejected(403, "BILLING_KEY_CHANNEL_MISMATCH");
      }
      if (!isObject(customer) || customer.id !== customerKey) return rejected(403, "CUSTOMER_MISMATCH");
      return { ok: true, data: { billingKey: authKey, customerKey, label: labelOf(methods) } };
    },

    /**
     * 설정 문제와 없는 빌링키만 응답 그대로 믿고, 나머지(성공·이미 결제됨·502·시간 초과)는 결제 조회로 정한다.
     * 502 PG_PROVIDER 는 카드 거절일 수도 장애일 수도 있어 FAILED 로 남았을 때만 거절이다.
     */
    async chargeBillingKey({ billingKey, customerKey, orderId, amount, orderName }, options) {
      // 청구와 조회를 합쳐 이 시각까지만 쓴다. 다시 조회해도 호출부가 계산한 시간을 넘기지 않는다.
      const until = Date.now() + Math.min(options?.timeoutMs ?? timeoutMs, timeoutMs) + LOOKUP_MS;
      const sent = await call("POST", `/payments/${path(orderId)}/billing-key`, {
        // 이메일은 카카오페이 청구에 필요하지 않고, 형식이 틀리면 결제가 막히므로 보내지 않는다.
        body: { storeId, billingKey, channelKey, orderName, customer: { id: customerKey }, amount: { total: amount }, currency: "KRW" },
        idempotencyKey: orderId,
        timeout: options?.timeoutMs,
      });
      if (!sent.ok && sent.kind === "rejected" && (sent.code.startsWith("PORTONE_") || KEY_GONE_TYPES.has(sent.code))) return sent;
      const reason = sent.ok ? "approved" : sent.kind === "rejected" ? sent.code : sent.reason;
      const approved = (result: Awaited<ReturnType<typeof find>>) => result.ok && APPROVED.has(result.data.status);
      let found = await find(orderId, { timeoutMs: LOOKUP_MS });
      // 돈은 나갔다는 답이다. 조회 한 번이 실패했다고 Pro 를 다음 청구 작업까지 미루지 않는다.
      for (let retry = 0; sent.ok && !approved(found) && retry < LOOKUP_RETRIES; retry += 1) {
        const left = until - Date.now() - lookupDelayMs;
        if (left <= 0) break;
        await new Promise((resolve) => setTimeout(resolve, lookupDelayMs));
        found = await find(orderId, { timeoutMs: Math.min(LOOKUP_MS, left) });
      }
      if (!found.ok) return unknown(reason);
      const { failure, ...payment } = found.data;
      if (APPROVED.has(payment.status)) return { ok: true, data: payment };
      return payment.status === "ABORTED" && !sent.ok ? rejected(402, "PAYMENT_FAILED", failure) : unknown(reason);
    },

    paymentByOrderId: find,
    paymentByKey: find,

    /** 받아들여졌지만 끝나지 않은 취소(REQUESTED)는 모름이다. 끝난 취소만 환불로 기록된다. */
    async cancelPayment({ paymentKey, reason, amount, remaining, idempotencyKey }) {
      // 멱등키는 3시간 뒤 사라진다. 앞선 취소가 아직 대기 중이면 또 보내지 않는다.
      const before = await find(paymentKey);
      if (!before.ok) return before;
      if (before.data.cancels?.some((cancel) => cancel.cancelStatus === "REQUESTED")) return unknown("CANCEL_REQUESTED");
      const result = await call("POST", `/payments/${path(paymentKey)}/cancel`, {
        body: { storeId, reason, amount, currentCancellableAmount: remaining ?? before.data.balanceAmount },
        idempotencyKey,
      });
      if (!result.ok) return result;
      const status = isObject(result.data.cancellation) ? text(result.data.cancellation.status) : "";
      if (status === "FAILED") return rejected(409, "CANCEL_FAILED");
      return status === "SUCCEEDED" ? find(paymentKey) : unknown(status === "REQUESTED" ? "CANCEL_REQUESTED" : "invalid_body");
    },

    /** 이미 없는 빌링키는 지운 것과 같다. */
    async deleteBillingKey(billingKey, options) {
      const result = await call("DELETE", `/billing-keys/${path(billingKey)}${query}`, { timeout: options?.timeoutMs });
      const gone = !result.ok && result.kind === "rejected" && (result.status === 404 || result.code === "BILLING_KEY_ALREADY_DELETED");
      return gone ? { ok: true, data: null } : result;
    },
  };
}
