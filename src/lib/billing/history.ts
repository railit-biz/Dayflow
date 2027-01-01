// 결제 내역의 타입·변환·문구. DB·네트워크 없이 계산만 한다(서버·화면·테스트가 공유).
import { BILLING_LABEL, formatPrice } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";
import { billingDate } from "./messages";

/** 화면에 보내는 결제 한 건. paymentKey 와 결제사 실패 메시지는 담지 않는다. */
export interface PaymentItem {
  id: string;
  /** 승인 시각. 승인되지 않았으면 청구를 시도한 시각(ISO). */
  at: string;
  billing: CheckoutBilling | null;
  amount: number;
  status: "pending" | "done" | "failed";
  refundedAmount: number;
  refundedAt: string | null;
  receiptUrl: string | null;
}

export interface PaymentPage {
  payments: PaymentItem[];
  /** 다음 쪽을 요청할 때 그대로 돌려보내는 값. 더 없으면 null. */
  nextCursor: string | null;
}

/** billing_payments 에서 읽는 열만. 민감한 열은 조회 단계부터 뺀다. */
export interface PaymentRow {
  order_id: string;
  billing: string;
  amount: number;
  status: string;
  approved_at: string | null;
  created_at: string;
  refunded_amount: number;
  refunded_at: string | null;
  receipt_url: string | null;
}

/** 카카오페이(포트원이 전달)와 예전에 쓰던 토스가 발급한 https 주소만 통과시킨다. 다른 주소면 링크를 만들지 않는다. */
export function safeReceiptUrl(value: string | null): string | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  const known = ["kakaopay.com", "kakao.com", "tosspayments.com"].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  return url.protocol === "https:" && known && !url.port && !url.username && !url.password ? url.href : null;
}

export function toPaymentItem(row: PaymentRow): PaymentItem {
  return {
    id: row.order_id,
    at: row.approved_at ?? row.created_at,
    billing: row.billing === "month" || row.billing === "year" ? row.billing : null,
    amount: row.amount,
    // 모르는 상태를 성공이나 실패로 단정하지 않는다.
    status: row.status === "done" || row.status === "failed" ? row.status : "pending",
    refundedAmount: row.refunded_amount,
    refundedAt: row.refunded_at,
    receiptUrl: safeReceiptUrl(row.receipt_url),
  };
}

export interface PaymentCursor {
  createdAt: string;
  orderId: string;
}

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const ORDER_ID = /^[A-Za-z0-9_=-]{10,64}$/;

/** DB 시각은 마이크로초까지 있어 Date 로 바꾸지 않고 받은 문자열을 그대로 쓴다. */
export function encodeCursor({ createdAt, orderId }: PaymentCursor): string {
  return `${createdAt}~${orderId}`;
}

/** 조회 조건에 들어가는 값이라 형식이 정확히 맞을 때만 돌려준다. */
export function decodeCursor(value: string): PaymentCursor | null {
  const [createdAt, orderId, ...rest] = value.split("~");
  if (rest.length || !orderId || !TIMESTAMP.test(createdAt) || !ORDER_ID.test(orderId)) return null;
  return Number.isNaN(Date.parse(createdAt)) ? null : { createdAt, orderId };
}

export interface PaymentView {
  date: string;
  plan: string;
  amount: string;
  label: string;
  tone: "neutral" | "alert";
  refund: string | null;
  /** 여러 영수증 링크를 구분해 읽을 수 있는 이름. */
  receiptLabel: string;
}

export function describePayment(item: PaymentItem): PaymentView {
  const date = billingDate(item.at);
  const amount = formatPrice(item.amount);
  const refunded = item.refundedAmount > 0;
  const label = refunded
    ? item.refundedAmount >= item.amount ? "전액 환불" : "부분 환불"
    : { pending: "확인 중", done: "결제 완료", failed: "결제 실패" }[item.status];
  return {
    date,
    plan: item.billing ? `Pro ${BILLING_LABEL[item.billing]}` : "Pro",
    amount,
    label,
    tone: !refunded && item.status === "failed" ? "alert" : "neutral",
    refund: refunded
      ? `${item.refundedAt ? `${billingDate(item.refundedAt)}에 ` : ""}${formatPrice(item.refundedAmount)} 환불했어요`
      : null,
    receiptLabel: `${date} ${amount} 결제 영수증, 새 창`,
  };
}
