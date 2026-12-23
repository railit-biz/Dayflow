import "server-only";
import { createHash } from "node:crypto";
// 토스페이먼츠 자동결제 API. 시크릿 키를 쓰므로 서버에서만 부른다.
// 문서: https://docs.tosspayments.com/guides/v2/billing/integration , https://docs.tosspayments.com/reference#자동결제
//
// 응답 분류
// - ok        HTTP 200
// - rejected  토스가 code 로 거절했다(카드 한도 초과, 잘못된 요청 등). 같은 요청을 다시 보내도 결과가 같다.
// - unknown   네트워크 오류·시간 초과·5xx·처리 중(409). 실제로 승인됐을 수 있어 같은 멱등키로 다시 확인해야 한다.

const API = "https://api.tosspayments.com";
/** 자동결제 승인은 최대 60초가 걸린다. */
const TIMEOUT_MS = 65_000;

export type TossFailure =
  | { ok: false; kind: "rejected"; status: number; code: string; message: string }
  | { ok: false; kind: "unknown"; reason: string };
export type TossResult<T> = { ok: true; data: T } | TossFailure;

/** 빌링키 발급 응답 중 쓰는 값. */
export interface TossBillingAuth {
  billingKey: string;
  customerKey: string;
  card?: { number?: string | null } | null;
  cardCompany?: string | null;
}

/** Payment 객체 중 쓰는 값. */
export interface TossPayment {
  paymentKey: string;
  orderId: string;
  status: string;
  totalAmount: number;
  approvedAt: string | null;
}

export interface TossChargeRequest {
  billingKey: string;
  customerKey: string;
  amount: number;
  orderId: string;
  orderName: string;
  customerEmail?: string;
}

/** 요청별 시간 제한. 함수 실행 시간(최대 60초) 안에 끝내야 하는 곳에서 줄여 쓴다. */
export interface TossCallOptions {
  timeoutMs?: number;
}

export interface TossClient {
  /** authKey 해시를 멱등키로 쓴다. 응답을 못 받았어도 같은 authKey 로 다시 부르면 발급된 빌링키를 돌려받는다. */
  issueBillingKey(authKey: string, customerKey: string, options?: TossCallOptions): Promise<TossResult<TossBillingAuth>>;
  /** 주문번호를 멱등키로 쓴다. 같은 주문을 다시 요청하면 토스가 첫 응답을 돌려준다(15일). */
  chargeBillingKey(request: TossChargeRequest, options?: TossCallOptions): Promise<TossResult<TossPayment>>;
  paymentByOrderId(orderId: string): Promise<TossResult<TossPayment>>;
  deleteBillingKey(billingKey: string): Promise<TossResult<unknown>>;
}

export function createTossClient({
  secretKey,
  fetch: request = globalThis.fetch,
  timeoutMs = TIMEOUT_MS,
}: {
  secretKey: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}): TossClient {
  // 시크릿 키 뒤에 콜론을 붙여 base64 로 인코딩한다(비밀번호 없음).
  const authorization = "Basic " + Buffer.from(secretKey + ":").toString("base64");

  async function call<T>(
    method: string,
    path: string,
    { body, idempotencyKey, timeout = timeoutMs }: { body?: object; idempotencyKey?: string; timeout?: number } = {},
  ): Promise<TossResult<T>> {
    const headers: Record<string, string> = { Authorization: authorization };
    if (body) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    let res: Response;
    try {
      res = await request(API + path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout),
        cache: "no-store",
      });
    } catch {
      return { ok: false, kind: "unknown", reason: "network" };
    }
    const json: unknown = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    const error = json && typeof json === "object" ? (json as { code?: unknown; message?: unknown }) : {};
    const code = typeof error.code === "string" ? error.code : "";
    if (!code || res.status >= 500 || res.status === 409) {
      return { ok: false, kind: "unknown", reason: code || `http_${res.status}` };
    }
    return {
      ok: false,
      kind: "rejected",
      status: res.status,
      code,
      message: typeof error.message === "string" ? error.message : "",
    };
  }

  // 토스 식별자는 불투명 문자열이라 형식을 검사하지 않고 경로에 넣을 때 인코딩만 한다.
  const path = (value: string) => encodeURIComponent(value);

  return {
    issueBillingKey: (authKey, customerKey, options) =>
      call<TossBillingAuth>("POST", "/v1/billing/authorizations/issue", {
        body: { authKey, customerKey },
        idempotencyKey: "issue_" + createHash("sha256").update(authKey).digest("hex"),
        timeout: options?.timeoutMs,
      }),
    chargeBillingKey: ({ billingKey, ...body }, options) =>
      call<TossPayment>("POST", `/v1/billing/${path(billingKey)}`, {
        body,
        idempotencyKey: body.orderId,
        timeout: options?.timeoutMs,
      }),
    paymentByOrderId: (orderId) => call<TossPayment>("GET", `/v1/payments/orders/${path(orderId)}`),
    deleteBillingKey: (billingKey) => call<unknown>("DELETE", `/v1/billing/${path(billingKey)}`),
  };
}

/** 환경 변수에 시크릿 키가 없으면 null — 결제를 열지 않는다. */
export function tossClientFromEnv(): TossClient | null {
  const secretKey = process.env.TOSS_SECRET_KEY;
  return secretKey ? createTossClient({ secretKey }) : null;
}

/** 등록한 카드를 화면에 보여 줄 문구. 예: "현대 43301234****123*" */
export function cardLabelOf(auth: TossBillingAuth): string | null {
  const parts = [auth.cardCompany, auth.card?.number].filter((part): part is string => typeof part === "string" && !!part);
  return parts.length ? parts.join(" ") : null;
}

/**
 * 거절 코드의 성격.
 * - merchant  우리 키·계약·설정 문제. 고객 탓이 아니므로 구독을 건드리지 않고 청구 작업을 멈춘다.
 * - temporary 잠시 뒤 다시 하면 되는 거절. 구독을 건드리지 않고 다음 실행에서 새 주문으로 다시 한다.
 * - lookup    이 주문이 이미 처리됐다는 응답. 주문번호로 조회해 실제 결과를 확인한다.
 * - declined  카드·고객 쪽 거절. 실패 횟수에 넣는다.
 * 목록에 없는 코드는 declined 로 본다. 문서: https://docs.tosspayments.com/reference/error-codes
 */
export type TossRejection = "merchant" | "temporary" | "lookup" | "declined";

const MERCHANT_CODES = new Set([
  "UNAUTHORIZED_KEY",
  "INVALID_API_KEY",
  "INCORRECT_BASIC_AUTH_FORMAT",
  "INVALID_AUTHORIZE_AUTH",
  "API_KEY_ACCESS_DENIED",
  "API_VERSION_UPDATE_NEEDED",
  "NOT_SUPPORTED_METHOD",
  "NOT_SUPPORTED_PROCESS",
  "FORBIDDEN_REQUEST",
  "NOT_FOUND_MERCHANT",
  "NOT_FOUND_MERCHANT_INTEGRATION",
]);
const TEMPORARY_CODES = new Set([
  "FORBIDDEN_CONSECUTIVE_REQUEST",
  "PROVIDER_ERROR",
  "ALREADY_PROCESSING_REQUEST",
  "DUPLICATED_REQUEST",
]);
const LOOKUP_CODES = new Set(["DUPLICATED_ORDER_ID", "ALREADY_PROCESSED_PAYMENT", "ALREADY_COMPLETED_PAYMENT"]);

export function classifyRejection(code: string): TossRejection {
  if (MERCHANT_CODES.has(code)) return "merchant";
  if (TEMPORARY_CODES.has(code)) return "temporary";
  if (LOOKUP_CODES.has(code)) return "lookup";
  return "declined";
}
