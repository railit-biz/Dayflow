import "server-only";
import { createHash, randomUUID } from "node:crypto";
// 토스페이먼츠 자동결제 API. 시크릿 키를 쓰므로 서버에서만 부른다.
// 문서: https://docs.tosspayments.com/guides/v2/billing/integration , https://docs.tosspayments.com/reference#자동결제
//
// 응답 분류
// - ok        HTTP 200 이고 본문을 읽었다.
// - rejected  토스가 code 로 거절했다(카드 한도 초과, 잘못된 요청 등). 같은 요청을 다시 보내도 결과가 같다.
// - unknown   네트워크 오류·시간 초과·5xx·처리 중·읽을 수 없는 본문. 실제로 승인됐을 수 있어 같은 멱등키로 다시 확인해야 한다.

const API = "https://api.tosspayments.com";
/** 자동결제 승인은 최대 60초가 걸린다. */
const TIMEOUT_MS = 65_000;
/** 카드 삭제는 실패해도 다시 청구되지 않으므로 오래 기다리지 않는다. */
const DELETE_TIMEOUT_MS = 4_000;

/** 같은 요청을 토스가 아직 처리하고 있다는 응답. 상태 코드가 400 이어도 거절이 아니라 결과를 모르는 것이다. */
const PROCESSING_CODES = new Set(["ALREADY_PROCESSING_REQUEST", "DUPLICATED_REQUEST", "IDEMPOTENT_REQUEST_PROCESSING"]);

export type TossFailure =
  | { ok: false; kind: "rejected"; status: number; code: string; message: string }
  | { ok: false; kind: "unknown"; reason: string };
export type TossResult<T> = { ok: true; data: T } | TossFailure;

/** 빌링키 발급 응답 중 쓰는 값. */
export interface TossBillingAuth {
  billingKey: string;
  customerKey: string;
  card?: { number?: string | null; issuerCode?: string | null; cardType?: string | null } | null;
  /** 화면 문구를 결제사 쪽에서 정할 때(카카오페이). 있으면 card 대신 그대로 쓴다. */
  label?: string;
}

/** 취소 한 건. transactionKey 로 구분한다. */
export interface TossCancel {
  cancelAmount: number;
  cancelReason: string;
  canceledAt: string;
  transactionKey: string;
  /** DONE 이면 취소가 끝났다. */
  cancelStatus: string;
}

/** Payment 객체 중 쓰는 값. */
export interface TossPayment {
  paymentKey: string;
  orderId: string;
  /** 승인되면 DONE, 일부 취소되면 PARTIAL_CANCELED, 전액 취소되면 CANCELED. */
  status: string;
  /** 취소돼도 바뀌지 않는 최초 결제 금액. */
  totalAmount: number;
  approvedAt: string | null;
  /** 취소하고 남은 금액. */
  balanceAmount?: number;
  cancels?: TossCancel[] | null;
  receipt?: { url?: string | null } | null;
  /** false 면 전액 취소만 된다. */
  isPartialCancelable?: boolean;
}

export interface TossCancelRequest {
  paymentKey: string;
  /** 최대 200자. */
  reason: string;
  /** 없으면 남은 금액을 모두 취소한다. */
  amount?: number;
  /** 취소하기 전에 남아 있다고 본 금액. 포트원은 실제 잔액과 다르면 취소하지 않는다. 토스는 쓰지 않는다. */
  remaining?: number;
  idempotencyKey: string;
}

export interface TossChargeRequest {
  billingKey: string;
  customerKey: string;
  amount: number;
  orderId: string;
  orderName: string;
  customerEmail?: string;
}

/** 요청별 시간 제한. 함수 실행 시간(최대 60초) 안에 끝내야 하는 곳에서 줄여 쓴다. 클라이언트의 제한보다 길어지지는 않는다. */
export interface TossCallOptions {
  timeoutMs?: number;
}

export interface TossIssueOptions extends TossCallOptions {
  /**
   * 같은 authKey 로 다시 불러도 앞서 발급한 빌링키를 돌려받지 않는다(토스가 이미 쓴 authKey 를 거절한다).
   * 카드 변경은 저장하지 못한 새 키를 지우므로, 지운 키를 다시 받아 저장하는 일이 없어야 한다.
   */
  once?: boolean;
}

export type PaymentProvider = "toss" | "portone";

export interface TossClient {
  /** 비어 있으면 토스. 다른 결제사에서 만든 구독과 주문을 가려내는 데 쓴다. */
  provider?: PaymentProvider;
  /** false 면 결과를 모르는 청구를 다시 보내지 않고 조회로만 확인한다. 같은 주문을 늦게 다시 보내면 두 번 결제될 수 있다. */
  idempotentCharge?: boolean;
  /** authKey 해시를 멱등키로 쓴다. 응답을 못 받았어도 같은 authKey 로 다시 부르면 발급된 빌링키를 돌려받는다. */
  issueBillingKey(authKey: string, customerKey: string, options?: TossIssueOptions): Promise<TossResult<TossBillingAuth>>;
  /** 주문번호를 멱등키로 쓴다. 같은 주문을 다시 요청하면 토스가 첫 응답을 돌려준다(15일). */
  chargeBillingKey(request: TossChargeRequest, options?: TossCallOptions): Promise<TossResult<TossPayment>>;
  paymentByOrderId(orderId: string, options?: TossCallOptions): Promise<TossResult<TossPayment>>;
  paymentByKey(paymentKey: string, options?: TossCallOptions): Promise<TossResult<TossPayment>>;
  /** 결제를 취소한다. 결과를 모르면(unknown) 조회로 확인하거나 같은 멱등키로 다시 부른다. */
  cancelPayment(request: TossCancelRequest): Promise<TossResult<TossPayment>>;
  deleteBillingKey(billingKey: string, options?: TossCallOptions): Promise<TossResult<unknown>>;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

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
    { body, idempotencyKey, timeout = timeoutMs, valid = isObject }: {
      body?: object;
      idempotencyKey?: string;
      timeout?: number;
      /** 200 응답의 본문이 쓸 수 있는 값인지. 아니면 결과를 모르는 것으로 본다. */
      valid?: (json: unknown) => boolean;
    } = {},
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
        signal: AbortSignal.timeout(Math.min(timeout, timeoutMs)),
        cache: "no-store",
      });
    } catch {
      return { ok: false, kind: "unknown", reason: "network" };
    }
    const json: unknown = await res.json().catch(() => null);
    if (res.ok) return valid(json) ? { ok: true, data: json as T } : { ok: false, kind: "unknown", reason: "invalid_body" };
    const error: { code?: unknown; message?: unknown } = isObject(json) ? json : {};
    const code = typeof error.code === "string" ? error.code : "";
    if (!code || res.status >= 500 || res.status === 409 || PROCESSING_CODES.has(code)) {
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
        idempotencyKey: "issue_" + (options?.once ? randomUUID() : createHash("sha256").update(authKey).digest("hex")),
        timeout: options?.timeoutMs,
        valid: (json) => isObject(json) && typeof json.billingKey === "string" && json.billingKey !== "",
      }),
    chargeBillingKey: ({ billingKey, ...body }, options) =>
      call<TossPayment>("POST", `/v1/billing/${path(billingKey)}`, {
        body,
        idempotencyKey: body.orderId,
        timeout: options?.timeoutMs,
      }),
    paymentByOrderId: (orderId, options) =>
      call<TossPayment>("GET", `/v1/payments/orders/${path(orderId)}`, { timeout: options?.timeoutMs }),
    paymentByKey: (paymentKey, options) =>
      call<TossPayment>("GET", `/v1/payments/${path(paymentKey)}`, { timeout: options?.timeoutMs }),
    cancelPayment: ({ paymentKey, reason, amount, idempotencyKey }) =>
      call<TossPayment>("POST", `/v1/payments/${path(paymentKey)}/cancel`, {
        body: { cancelReason: reason, cancelAmount: amount },
        idempotencyKey,
      }),
    // 삭제에 성공하면 본문이 비어 있다.
    deleteBillingKey: (billingKey, options) =>
      call<unknown>("DELETE", `/v1/billing/${path(billingKey)}`, { timeout: options?.timeoutMs, valid: () => true }),
  };
}

/** 환경 변수에 시크릿 키가 없으면 null — 결제를 열지 않는다. */
export function tossClientFromEnv(options: TossCallOptions = {}): TossClient | null {
  const secretKey = process.env.TOSS_SECRET_KEY;
  return secretKey ? createTossClient({ secretKey, ...options }) : null;
}

/** 저장된 결제 수단. 결제사는 따로 저장하지 않고, 포트원이 늘 "카카오페이"로 시작하는 이름을 주는 것으로 구분한다. */
export interface StoredCard {
  billingKey: string | null;
  cardLabel: string | null;
}

/** 지금 결제사가 아닌 곳에서 등록한 결제 수단인지. 그 빌링키로 청구할 수 없고, 그 구독의 주문도 조회할 수 없다. */
export function isForeignCard(toss: TossClient, { cardLabel }: StoredCard): boolean {
  const provider: PaymentProvider = cardLabel?.startsWith("카카오페이") ? "portone" : "toss";
  return provider !== (toss.provider ?? "toss");
}

/** 지금 결제사가 아닌 곳에서 승인된 결제인지. 포트원만 결제 키가 주문번호와 같다. */
export function isForeignPayment(toss: TossClient, { orderId, paymentKey }: { orderId: string; paymentKey: string | null }): boolean {
  const provider: PaymentProvider = paymentKey === orderId ? "portone" : "toss";
  return paymentKey !== null && provider !== (toss.provider ?? "toss");
}

/** 우리 쪽에서 더 쓰지 않는 빌링키를 결제사에서도 지운다. */
export async function discardBillingKey(toss: TossClient, card: StoredCard) {
  const { billingKey } = card;
  if (!billingKey) return;
  if (isForeignCard(toss, card)) {
    console.warn("[billing] 다른 결제사에서 등록한 빌링키라 지우지 못했어요. 그 결제사에서 정리하세요");
    return;
  }
  const result = await toss.deleteBillingKey(billingKey, { timeoutMs: DELETE_TIMEOUT_MS });
  // 키를 못 지워도 우리 쪽에서 지웠으므로 다시 청구하지 않는다. 토스 대시보드에서 정리할 수 있게 남긴다.
  if (!result.ok) console.warn(`[billing] 빌링키 삭제 실패: ${result.kind === "rejected" ? result.code : result.reason}`);
}

/** 저장할 영수증 주소. https 가 아니거나 비정상적으로 길면 버린다(영수증 때문에 승인 기록이 막히지 않게). */
export function receiptUrlOf(payment: TossPayment): string | null {
  const url = payment.receipt?.url;
  return typeof url === "string" && url.startsWith("https://") && url.length <= 2000 ? url : null;
}

// 카드 발급사 코드(https://docs.tosspayments.com/codes/org-codes).
// API 버전 2024-06-01 부터 응답에 카드사 이름(cardCompany)이 없고 코드만 온다.
const CARD_ISSUERS: Record<string, string> = {
  "3K": "기업", "46": "광주", "71": "롯데", "30": "산업", "31": "BC", "51": "삼성", "38": "새마을", "41": "신한",
  "62": "신협", "36": "씨티", "33": "우리", W1: "우리", "37": "우체국", "39": "저축은행", "35": "전북", "42": "제주",
  "15": "카카오뱅크", "3A": "케이뱅크", "24": "토스뱅크", "21": "하나", "61": "현대", "11": "KB국민", "91": "NH농협", "34": "수협",
  "6D": "다이너스", "4M": "마스터", "3C": "유니온페이", "7A": "아멕스", "4J": "JCB", "4V": "비자",
};

/** 등록한 카드를 화면에 보여 줄 문구. 예: "현대 신용카드 (끝번호 123*)" */
export function cardLabelOf(auth: TossBillingAuth): string | null {
  if (auth.label) return auth.label;
  if (!auth.card) return null;
  const { issuerCode, cardType, number } = auth.card;
  const issuer = issuerCode ? CARD_ISSUERS[issuerCode] : undefined;
  const kind = cardType === "신용" || cardType === "체크" || cardType === "기프트" ? `${cardType}카드` : "카드";
  const tail = number && number.length > 4 ? `(끝번호 ${number.slice(-4)})` : null;
  if (!issuer && !tail) return null;
  return [issuer, kind, tail].filter(Boolean).join(" ");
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
  // 포트원(portone.ts 가 붙인 이름)
  "PORTONE_UNAUTHORIZED",
  "PORTONE_FORBIDDEN",
  "PORTONE_INVALID_REQUEST",
  "PORTONE_CHANNEL_NOT_FOUND",
]);
const TEMPORARY_CODES = new Set(["FORBIDDEN_CONSECUTIVE_REQUEST", "PROVIDER_ERROR"]);
const LOOKUP_CODES = new Set(["DUPLICATED_ORDER_ID", "ALREADY_PROCESSED_PAYMENT", "ALREADY_COMPLETED_PAYMENT"]);

export function classifyRejection(code: string): TossRejection {
  if (MERCHANT_CODES.has(code)) return "merchant";
  if (TEMPORARY_CODES.has(code)) return "temporary";
  if (LOOKUP_CODES.has(code)) return "lookup";
  return "declined";
}
