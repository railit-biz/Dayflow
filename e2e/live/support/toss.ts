// 앱 서버가 부르는 토스 자동결제 API 의 가짜. 청구·취소가 실제로 나가지 않는다.
// 거절·시간 초과·환불은 tests/server 가 다루므로 여기서는 성공 경로와 잘못된 요청만 구분한다.
import { KEYS } from "./env";
import { ApiError, Unsupported } from "./errors";

interface Card {
  customerKey: string;
  billingKey: string;
  deleted: boolean;
}

export interface Charge {
  customerKey: string;
  billingKey: string;
  orderId: string;
  amount: number;
}

type Body = Record<string, unknown>;

/** 카드를 등록할 때마다 다른 카드를 준다. 화면에는 "현대 신용카드 (끝번호 001*)" 처럼 보인다. */
const CARDS = [
  { issuerCode: "61", cardType: "신용" },
  { issuerCode: "41", cardType: "체크" },
];

export class FakeToss {
  readonly cards: Card[] = [];
  readonly charges: Charge[] = [];
  private readonly usedAuthKeys = new Set<string>();
  /** 같은 멱등키로 다시 부르면 첫 응답을 돌려준다. */
  private readonly answered = new Map<string, unknown>();

  handle(method: string, path: string, headers: Headers, body: Body): unknown {
    const expected = `Basic ${Buffer.from(`${KEYS.tossSecret}:`).toString("base64")}`;
    if (headers.get("authorization") !== expected) throw new ApiError(401, "UNAUTHORIZED_KEY", "인증되지 않은 시크릿 키");

    const key = headers.get("idempotency-key");
    if (key && this.answered.has(key)) return this.answered.get(key);
    const answer = this.respond(method, path, body);
    if (key) this.answered.set(key, answer);
    return answer;
  }

  private respond(method: string, path: string, body: Body): unknown {
    if (method === "POST" && path === "/v1/billing/authorizations/issue") {
      return this.issue(String(body.authKey), String(body.customerKey));
    }
    const billingKey = /^\/v1\/billing\/([^/]+)$/.exec(path)?.[1];
    if (!billingKey || (method !== "POST" && method !== "DELETE")) throw new Unsupported(`토스 ${method} ${path}`);
    const card = this.cards.find((entry) => entry.billingKey === decodeURIComponent(billingKey) && !entry.deleted);
    if (!card) throw new ApiError(400, "INVALID_BILL_KEY_REQUEST", "빌링키를 찾을 수 없습니다.");
    if (method === "DELETE") {
      card.deleted = true;
      return null;
    }
    return this.charge(card, body);
  }

  private issue(authKey: string, customerKey: string) {
    if (!authKey.startsWith("e2e-auth-") || this.usedAuthKeys.has(authKey)) {
      throw new ApiError(400, "INVALID_REQUEST", "잘못된 authKey");
    }
    this.usedAuthKeys.add(authKey);
    const order = this.cards.filter((card) => card.customerKey === customerKey).length + 1;
    const card = { customerKey, billingKey: `e2e-billing-${customerKey}-${order}`, deleted: false };
    this.cards.push(card);
    return {
      billingKey: card.billingKey,
      customerKey,
      card: { ...CARDS[(order - 1) % CARDS.length], number: `43301234****${String(order).padStart(3, "0")}*` },
    };
  }

  private charge(card: Card, body: Body) {
    const { customerKey, orderId, amount } = body;
    if (customerKey !== card.customerKey || typeof orderId !== "string" || typeof amount !== "number") {
      throw new ApiError(400, "INVALID_REQUEST", "잘못된 청구 요청");
    }
    this.charges.push({ customerKey: card.customerKey, billingKey: card.billingKey, orderId, amount });
    return {
      paymentKey: `e2e-payment-${orderId}`,
      orderId,
      status: "DONE",
      totalAmount: amount,
      balanceAmount: amount,
      approvedAt: new Date().toISOString(),
      cancels: null,
      // 앱은 tosspayments.com 주소일 때만 영수증 링크를 만든다. 테스트는 링크를 열지 않는다.
      receipt: { url: `https://dashboard.tosspayments.com/receipt/${orderId}` },
    };
  }
}
