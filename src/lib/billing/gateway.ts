import "server-only";
// 결제 흐름(service.ts, reconcile.ts)이 결제사를 부르는 모양과, 결제사와 상관없이 쓰는 판단. 실제 호출은 portone.ts 에 있다.
//
// 응답 분류
// - ok        결제사가 처리했고 본문을 읽었다.
// - rejected  결제사가 code 로 거절했다. 같은 요청을 다시 보내도 결과가 같다.
// - unknown   네트워크 오류·시간 초과·5xx·처리 중·읽을 수 없는 본문. 실제로 승인됐을 수 있어 조회로 확인해야 한다.

/** 빌링키 삭제는 실패해도 다시 청구되지 않으므로 오래 기다리지 않는다. */
const DELETE_TIMEOUT_MS = 4_000;

export type GatewayFailure =
  | { ok: false; kind: "rejected"; status: number; code: string; message: string }
  | { ok: false; kind: "unknown"; reason: string };
export type GatewayResult<T> = { ok: true; data: T } | GatewayFailure;

export interface IssuedBillingKey {
  billingKey: string;
  customerKey: string;
  /** 화면에 보여 줄 결제 수단 이름. */
  label: string;
}

/** 취소 한 건. transactionKey 로 구분한다. */
export interface GatewayCancel {
  cancelAmount: number;
  cancelReason: string;
  canceledAt: string;
  transactionKey: string;
  /** DONE 이면 취소가 끝났다. REQUESTED 면 받아들여졌지만 아직 끝나지 않았다. */
  cancelStatus: string;
}

export interface GatewayPayment {
  paymentKey: string;
  orderId: string;
  /** 승인되면 DONE, 일부 취소되면 PARTIAL_CANCELED, 전액 취소되면 CANCELED. */
  status: string;
  /** 취소돼도 바뀌지 않는 최초 결제 금액. */
  totalAmount: number;
  approvedAt: string | null;
  /** 취소하고 남은 금액. */
  balanceAmount?: number;
  cancels?: GatewayCancel[] | null;
  receipt?: { url?: string | null } | null;
}

export interface CancelRequest {
  paymentKey: string;
  /** 최대 200자. */
  reason: string;
  /** 없으면 남은 금액을 모두 취소한다. */
  amount?: number;
  /** 취소하기 전에 남아 있다고 본 금액. 실제 잔액과 다르면 취소하지 않는다. */
  remaining?: number;
  idempotencyKey: string;
}

export interface ChargeRequest {
  billingKey: string;
  customerKey: string;
  amount: number;
  orderId: string;
  orderName: string;
  customerEmail?: string;
}

/** 요청별 시간 제한. 함수 실행 시간(최대 60초) 안에 끝내야 하는 곳에서 줄여 쓴다. 클라이언트의 제한보다 길어지지는 않는다. */
export interface CallOptions {
  timeoutMs?: number;
}

export interface PaymentGateway {
  /** authKey: 결제창이 준 값. 이 고객이 발급한 키인지 확인한다. 지운 키는 다시 받지 않는다. */
  issueBillingKey(authKey: string, customerKey: string, options?: CallOptions): Promise<GatewayResult<IssuedBillingKey>>;
  /** 같은 주문을 늦게 다시 보내면 두 번 결제될 수 있다. 결과를 모르면(unknown) 다시 보내지 않고 조회로 확인한다. */
  chargeBillingKey(request: ChargeRequest, options?: CallOptions): Promise<GatewayResult<GatewayPayment>>;
  paymentByOrderId(orderId: string, options?: CallOptions): Promise<GatewayResult<GatewayPayment>>;
  paymentByKey(paymentKey: string, options?: CallOptions): Promise<GatewayResult<GatewayPayment>>;
  /** 결제를 취소한다. 결과를 모르면(unknown) 조회로 확인하거나 같은 멱등키로 다시 부른다. */
  cancelPayment(request: CancelRequest): Promise<GatewayResult<GatewayPayment>>;
  deleteBillingKey(billingKey: string, options?: CallOptions): Promise<GatewayResult<unknown>>;
}

/** 저장된 결제 수단. */
export interface StoredCard {
  billingKey: string | null;
  cardLabel: string | null;
}

// 포트원을 쓰기 전에 토스페이먼츠로 만든 구독과 결제가 DB 에 남아 있다. 결제사를 따로 저장하지 않아 아래 두 가지로 가려낸다.

/** 예전 결제사에서 등록한 결제 수단인지. 포트원은 늘 "카카오페이"로 시작하는 이름을 준다. 그 빌링키로 청구할 수 없고, 그 구독의 주문도 조회할 수 없다. */
export function isForeignCard({ cardLabel }: StoredCard): boolean {
  return !cardLabel?.startsWith("카카오페이");
}

/** 예전 결제사에서 승인된 결제인지. 포트원은 결제 키가 주문번호와 같다. */
export function isForeignPayment({ orderId, paymentKey }: { orderId: string; paymentKey: string | null }): boolean {
  return paymentKey !== null && paymentKey !== orderId;
}

/** 우리 쪽에서 더 쓰지 않는 빌링키를 결제사에서도 지운다. */
export async function discardBillingKey(gateway: PaymentGateway, card: StoredCard) {
  const { billingKey } = card;
  if (!billingKey) return;
  if (isForeignCard(card)) {
    console.warn("[billing] 다른 결제사에서 등록한 빌링키라 지우지 못했어요. 그 결제사에서 정리하세요");
    return;
  }
  const result = await gateway.deleteBillingKey(billingKey, { timeoutMs: DELETE_TIMEOUT_MS });
  // 키를 못 지워도 우리 쪽에서 지웠으므로 다시 청구하지 않는다. 결제사 관리자 화면에서 정리할 수 있게 남긴다.
  if (!result.ok) console.warn(`[billing] 빌링키 삭제 실패: ${result.kind === "rejected" ? result.code : result.reason}`);
}

/** 저장할 영수증 주소. https 가 아니거나 비정상적으로 길면 버린다(영수증 때문에 승인 기록이 막히지 않게). */
export function receiptUrlOf(payment: GatewayPayment): string | null {
  const url = payment.receipt?.url;
  return typeof url === "string" && url.startsWith("https://") && url.length <= 2000 ? url : null;
}

/** 등록한 결제 수단을 화면에 보여 줄 문구. 예: "카카오페이 · 신한카드" */
export function cardLabelOf(issued: IssuedBillingKey): string {
  return issued.label;
}

/**
 * 거절 코드의 성격.
 * - merchant  우리 키·계약·설정 문제. 고객 탓이 아니므로 구독을 건드리지 않고 청구 작업을 멈춘다.
 * - declined  고객 쪽 거절. 실패 횟수에 넣는다.
 */
export type Rejection = "merchant" | "declined";

/** portone.ts 가 설정 문제에 붙이는 이름. */
const MERCHANT_CODES = new Set(["PORTONE_UNAUTHORIZED", "PORTONE_FORBIDDEN", "PORTONE_INVALID_REQUEST", "PORTONE_CHANNEL_NOT_FOUND"]);

export const classifyRejection = (code: string): Rejection => (MERCHANT_CODES.has(code) ? "merchant" : "declined");
