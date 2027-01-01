// 앱 서버가 부르는 포트원 V2 API 의 가짜. 청구·삭제가 실제로 나가지 않는다.
// 응답 모양은 공식 명세(https://developers.portone.io/api/rest-v2)를 따른다.
// 거절·시간 초과·환불은 tests/server/portone.test.ts 가 다루므로 여기서는 성공 경로와 잘못된 요청만 구분한다.
import { randomUUID } from "node:crypto";
import { KEYS } from "./env";
import { ApiError, Unsupported } from "./errors";

interface BillingKey {
  customerKey: string;
  billingKey: string;
  deleted: boolean;
  issuedAt: string;
  /** 카드 이름을 주지 않는 등록도 있다. 그때 화면은 "카카오페이" 만 쓴다. */
  cardName?: string;
}

export interface Charge {
  customerKey: string;
  billingKey: string;
  orderId: string;
  amount: number;
}

interface Payment extends Charge {
  orderName: string;
  paidAt: string;
}

type Body = Record<string, unknown>;

const CHANNEL = { type: "LIVE", id: "e2e-channel-id", key: KEYS.portoneChannel, name: "카카오페이", pgProvider: "KAKAOPAY", pgMerchantId: "e2e" };

export class FakePortone {
  readonly cards: BillingKey[] = [];
  readonly charges: Payment[] = [];

  /** 결제창이 빌링키를 발급한다. 앱 서버가 아니라 브라우저가 부른다. */
  issue(customerKey: string) {
    const order = this.cards.filter((card) => card.customerKey === customerKey).length + 1;
    const card: BillingKey = {
      customerKey,
      billingKey: `billing-key-e2e-${randomUUID()}`,
      deleted: false,
      issuedAt: new Date().toISOString(),
      cardName: order === 1 ? "현대카드" : undefined,
    };
    this.cards.push(card);
    return { billingKey: card.billingKey };
  }

  handle(method: string, url: URL, headers: Headers, body: Body): unknown {
    if (headers.get("authorization") !== `PortOne ${KEYS.portoneSecret}`) throw new ApiError(401, "UNAUTHORIZED", "인증 실패");
    const storeId = method === "POST" ? body.storeId : url.searchParams.get("storeId");
    if (storeId !== KEYS.portoneStore) throw new ApiError(403, "FORBIDDEN", "다른 상점");

    const [, kind, id, action] = /^\/portone\/(billing-keys|payments)\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname) ?? [];
    const route = `${method} ${kind}${action ? `/${action}` : ""}`;
    const target = decodeURIComponent(id ?? "");
    if (route === "GET billing-keys") return this.keyInfo(this.key(target));
    if (route === "DELETE billing-keys") {
      const card = this.key(target);
      if (card.deleted) throw new ApiError(409, "BILLING_KEY_ALREADY_DELETED", "이미 지운 빌링키");
      card.deleted = true;
      return { deletedAt: new Date().toISOString() };
    }
    if (route === "GET payments") {
      const payment = this.charges.find((charge) => charge.orderId === target);
      if (!payment) throw new ApiError(404, "PAYMENT_NOT_FOUND", "결제 건이 없습니다.");
      return paymentInfo(payment);
    }
    if (route === "POST payments/billing-key") return this.charge(target, headers, body);
    throw new Unsupported(`포트원 ${method} ${url.pathname}`);
  }

  private key(billingKey: string) {
    const card = this.cards.find((entry) => entry.billingKey === billingKey);
    if (!card) throw new ApiError(404, "BILLING_KEY_NOT_FOUND", "빌링키가 없습니다.");
    return card;
  }

  private keyInfo({ billingKey, customerKey, deleted, issuedAt, cardName }: BillingKey) {
    return {
      status: deleted ? "DELETED" : "ISSUED",
      billingKey,
      merchantId: "e2e-merchant",
      storeId: KEYS.portoneStore,
      methods: [{
        type: "BillingKeyPaymentMethodEasyPay",
        provider: "KAKAOPAY",
        ...(cardName ? { method: { type: "BillingKeyPaymentMethodCard", card: { name: cardName } } } : {}),
      }],
      channels: [CHANNEL],
      customer: { id: customerKey },
      issuedAt,
    };
  }

  private charge(paymentId: string, headers: Headers, body: Body) {
    // 따옴표까지 포함하는 것이 규격이다.
    if (!/^"[\x21\x23-\x7e]{16,256}"$/.test(headers.get("idempotency-key") ?? "")) {
      throw new ApiError(400, "INVALID_REQUEST", "잘못된 멱등키");
    }
    if (body.channelKey !== KEYS.portoneChannel) throw new ApiError(404, "CHANNEL_NOT_FOUND", "채널이 없습니다.");
    const card = this.key(String(body.billingKey));
    if (card.deleted) throw new ApiError(409, "BILLING_KEY_ALREADY_DELETED", "이미 지운 빌링키");
    const { amount, customer, orderName, currency } = body;
    const total = isObject(amount) ? amount.total : undefined;
    if (!isObject(customer) || customer.id !== card.customerKey || typeof total !== "number" || typeof orderName !== "string" || !orderName || currency !== "KRW") {
      throw new ApiError(400, "INVALID_REQUEST", "잘못된 청구 요청");
    }
    if (this.charges.some((charge) => charge.orderId === paymentId)) throw new ApiError(409, "ALREADY_PAID", "이미 결제됨");
    const paidAt = new Date().toISOString();
    this.charges.push({ customerKey: card.customerKey, billingKey: card.billingKey, orderId: paymentId, amount: total, orderName, paidAt });
    // 금액과 상태는 주지 않는다. 앱이 결제를 다시 조회해야 안다.
    return { payment: { pgTxId: `e2e-pg-${paymentId}`, paidAt } };
  }
}

function paymentInfo({ orderId, amount, billingKey, customerKey, orderName, paidAt }: Payment) {
  return {
    status: "PAID",
    id: orderId,
    transactionId: `e2e-tx-${orderId}`,
    merchantId: "e2e-merchant",
    storeId: KEYS.portoneStore,
    channel: CHANNEL,
    version: "V2",
    billingKey,
    requestedAt: paidAt,
    updatedAt: paidAt,
    statusChangedAt: paidAt,
    orderName,
    amount: { total: amount, taxFree: 0, discount: 0, paid: amount, cancelled: 0, cancelledTaxFree: 0 },
    currency: "KRW",
    customer: { id: customerKey },
    paidAt,
    // 실제 영수증 도메인은 확인하지 못했다. 앱이 허용하는 주소면 된다. 테스트는 링크를 열지 않는다.
    receiptUrl: `https://pg-web.kakao.com/e2e/${orderId}`,
  };
}

const isObject = (value: unknown): value is Body => typeof value === "object" && value !== null;
