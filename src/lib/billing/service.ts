import "server-only";
import { createHash } from "node:crypto";
// Pro 자동결제 흐름. 저장소·토스·플랜 반영을 주입받아 라우트와 테스트가 같은 코드를 쓴다.
//
// 이중 청구 방지
// 1. 청구 전에 구독 행을 선점한다. pending_order_id 가 비어 있고 상태·빌링키·다음 청구 시각이
//    읽었을 때와 같을 때만 주문번호를 채운다. 다른 실행이 이미 청구했거나 그사이 해지했으면 선점에 실패한다.
// 2. 주문번호를 토스 멱등키로 쓴다. 결과를 모르면 pending_order_id 를 남겨 두고 다음 실행에서 같은 주문으로 다시 묻는다.
//    포트원처럼 멱등키가 짧게 남는 결제사(idempotentCharge: false)는 다시 보내지 않고 조회로만 확인한다.
// 3. 결과는 pending_order_id 가 그 주문일 때만 반영하고, 반영과 동시에 비운다.
// 4. 결과를 모르는 동안 받은 해지는 cancel_requested_at 에 남긴다. 그 뒤로는 청구 요청을 보내지 않고 조회로만 확인하며,
//    결과를 반영하는 같은 갱신에서 해지까지 한다. 예약을 못 보고 읽은 결과는 반영되지 않으므로 다시 읽어 해지로 바꾼다.
//
// 청구 기록(billing_payments)은 환불할 때 어느 결제인지 찾는 근거라, 남기지 못하면 다음 단계로 넘어가지 않는다.
import type { PlanTier } from "@/data/plan/types";
import { TRIAL_DAYS } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";
import {
  afterCancel,
  afterChargeFailure,
  afterChargeSuccess,
  afterGrace,
  afterPeriodEnd,
  afterReservedFailure,
  afterReservedSuccess,
  chargeAmount,
  graceEnd,
  isEntitled,
  isRenewing,
  orderName,
  planRegistration,
  RETRY_DELAY_MS,
  type BillingStatus,
  type BillingSubscription,
  type BillingSummary,
  type SubscriptionPatch,
} from "./cycle";
import { reconcileOrder, turnOffPro } from "./reconcile";
import { cardLabelOf, classifyRejection, discardBillingKey, isForeignCard, isForeignPayment, receiptUrlOf, type StoredCard, type TossClient, type TossPayment, type TossResult } from "./toss";

/** 조건부 갱신의 조건. 적은 필드가 모두 지금 값과 같을 때만 바꾼다(null 은 비어 있음). */
export interface UpdateGuard {
  pendingOrderId?: string | null;
  status?: BillingStatus;
  billingKey?: string | null;
  nextChargeAt?: string | null;
  planOffAt?: string | null;
  cancelRequestedAt?: string | null;
  /** 읽은 뒤 어떤 갱신도 없었을 때만 바꾼다. */
  updatedAt?: string;
}

/** 청구 기록 한 건. */
export interface StoredPayment {
  orderId: string;
  /** 탈퇴하면 null. */
  userId: string | null;
  billing: CheckoutBilling;
  amount: number;
  status: "pending" | "done" | "failed";
  paymentKey: string | null;
  approvedAt: string | null;
  /** 이 결제로 산 이용 기간의 끝. */
  periodEnd: string | null;
  /** 지금까지 취소된 금액의 합. */
  refundedAmount: number;
  /** 마지막 취소 시각. */
  refundedAt: string | null;
  /** 환불에 따른 구독·플랜 처리를 마친 시각. */
  refundAppliedAt: string | null;
  receiptUrl: string | null;
  /** 주문을 만든 시각. 토스에는 이 뒤에만 보낸다. */
  createdAt: string;
}

/** 기록할 취소 한 건. */
export interface RefundEntry {
  transactionKey: string;
  amount: number;
  reason: string | null;
  canceledAt: string;
}

export interface BillingStore {
  get(userId: string): Promise<BillingSubscription | null>;
  /** 없으면 만들고, 이미 있으면 기존 행을 돌려준다. */
  create(userId: string, customerKey: string): Promise<BillingSubscription>;
  /** 조건부 갱신. 바꾼 행이 있으면 true. */
  update(userId: string, patch: SubscriptionPatch, guard?: UpdateGuard): Promise<boolean>;
  /** 청구할 때가 된 구독과, 결과를 아직 모르는 청구(pending_order_id)가 있는 구독. */
  due(now: Date, limit: number): Promise<BillingSubscription[]>;
  /** 해지 후 기간이 끝난 구독과, 끝났지만 플랜을 아직 내리지 못한(planOffAt) 구독. */
  ending(now: Date, limit: number): Promise<BillingSubscription[]>;
  /** 청구 시도를 남긴다. 같은 주문이 이미 있으면 그대로 둔다. */
  logPayment(entry: { orderId: string; userId: string; billing: CheckoutBilling; amount: number }): Promise<void>;
  /** 청구 결과를 남긴다. 이미 승인으로 기록된 결제는 바꾸지 않는다(먼저 끝난 실행의 기록이 남는다). */
  finishPayment(
    orderId: string,
    result:
      | { status: "done"; paymentKey: string; approvedAt: string | null; periodEnd: string | null; receiptUrl: string | null }
      | { status: "failed"; code: string; message: string },
  ): Promise<void>;
  email(userId: string): Promise<string | undefined>;
  payment(orderId: string): Promise<StoredPayment | null>;
  /** since 부터 처음 청구해 본 시각. 없으면 null. */
  firstAttemptAt(userId: string, since: Date): Promise<string | null>;
  /** 이 사용자의 마지막 승인 결제. */
  lastPaid(userId: string): Promise<StoredPayment | null>;
  /** 전액 환불로 기록됐지만 구독·플랜에 반영하지 못한 주문번호. */
  unappliedRefunds(limit: number): Promise<string[]>;
  /** 취소를 중복 없이 기록하고 합계를 돌려준다. 승인된 결제가 아니거나 총액을 넘으면 예외. */
  recordRefunds(orderId: string, refunds: RefundEntry[]): Promise<{ refundedAmount: number; refundedAt: string | null; added: number }>;
  markRefundApplied(orderId: string, at: Date): Promise<void>;
}

export interface BillingDeps {
  store: BillingStore;
  toss: TossClient;
  /** profiles.plan 반영. at 보다 늦은 변경이 이미 있으면 그대로 두고 true. 반영하지 못해 다시 해야 하면 false. */
  setPlan(userId: string, tier: PlanTier, at: Date): Promise<boolean>;
  now(): Date;
  newOrderId(): string;
  newCustomerKey(): string;
}

export interface BillingAccount {
  userId: string;
  email?: string;
  tier: PlanTier;
}

export type PrepareResult =
  /** ticket: 등록을 시작한 때의 구독을 가리키는 값. 돌아올 주소에 붙여 두면 그사이 구독이 달라졌는지 알 수 있다. */
  | { ok: true; customerKey: string; ticket: string; trial: boolean; amount: number; firstChargeAt: string | null }
  | { ok: false; reason: "already_pro" | "already_subscribed" };

export type ConfirmResult =
  | { ok: true; status: BillingStatus }
  | { ok: false; reason: "customer_mismatch" | "already_subscribed" | "pending" }
  /** 이 주소로 시작한 등록은 이미 끝났거나 그사이 구독이 달라졌다. 구독은 그대로 두었다. */
  | { ok: false; reason: "registration_closed" }
  | { ok: false; reason: "card_rejected" | "charge_failed"; code: string; message: string }
  | { ok: false; reason: "toss_unavailable" | "store_error" };

export type CardPrepareResult =
  /** ticket: 바꾸려는 카드를 가리키는 값. 돌아올 주소에 붙여 두면 그사이 카드가 바뀌었는지 알 수 있다. */
  | { ok: true; customerKey: string; ticket: string }
  | { ok: false; reason: "not_subscribed" | "payment_in_progress" };

/** 실패하면 모두 기존 카드를 그대로 쓴다. 단 store_error 는 바뀌었는지 확인하지 못한 경우도 있다. */
export type CardChangeResult =
  | { ok: true }
  /** 이 주소를 만든 뒤 카드가 이미 바뀌었다. 같은 주소를 두 번 열면 여기로 온다. */
  | { ok: false; reason: "already_changed" }
  | { ok: false; reason: "customer_mismatch" | "not_subscribed" | "payment_in_progress" }
  | { ok: false; reason: "card_rejected"; code: string; message: string }
  | { ok: false; reason: "toss_unavailable" | "store_error" };

export type CancelResult =
  | { ok: true; summary: BillingSummary }
  | { ok: false; reason: "not_subscribed" | "payment_in_progress" | "store_error" };

type ChargeOutcome =
  | { kind: "paid"; orderId: string; patch: SubscriptionPatch }
  | { kind: "declined"; orderId: string; code: string; message: string }
  /** 승인됐지만 그사이 전액 취소됐다. 구독과 플랜은 이미 끝냈다. */
  | { kind: "refunded" }
  /** 고객 탓이 아닌 거절. 청구되지 않았고, 선점은 호출부가 푼다. merchant 면 이번 실행을 멈춘다. */
  | { kind: "retry"; orderId: string; code: string; merchant: boolean }
  /** 결과를 모른다. pending_order_id 를 남겨 다음 실행이 확인한다. halt 면 우리 키·계약 문제라 이번 실행을 멈춘다. */
  | { kind: "unknown"; halt?: boolean }
  | { kind: "busy" };

type Settled =
  /** 승인된 결제. 일부나 전부가 취소됐을 수 있다. */
  | { kind: "approved"; payment: TossPayment }
  | { kind: "declined"; code: string; message: string }
  | { kind: "retry"; code: string; message: string; merchant: boolean }
  | { kind: "unknown"; halt?: boolean };

/** 함수 실행 시간(최대 60초) 안에 끝내기 위한 토스 호출 시간 제한. 넘기면 결과를 모르는 것으로 보고 다음 실행이 확인한다. */
const CRON_CHARGE_TIMEOUT_MS = 15_000;
const CONFIRM_ISSUE_TIMEOUT_MS = 15_000;
const CONFIRM_CHARGE_TIMEOUT_MS = 30_000;
const LOOKUP = { timeoutMs: 4_000 };
/**
 * 이 시간이 지나면 새 청구를 시작하지 않는다. 마지막 한 건이 직전 결제 조회(4초), 승인(15초), 결과 조회 두 번(4초씩)을
 * 모두 기다려도 구독과 플랜까지 60초 안에 반영한다.
 */
const CRON_BUDGET_MS = 30_000;
/** 남은 환불을 마무리하는 데 쓰는 시간. 넘기면 청구로 넘어간다. 청구 전에도 직전 결제를 확인하므로 환불된 사람을 청구하지는 않는다. */
const REFUND_BUDGET_MS = 10_000;
/** 한 번에 마무리하는 환불 수. */
const REFUND_BATCH = 20;
/** 한 번에 읽는 청구 대상 수. 시간 안에 못 끝낸 나머지는 다음 실행으로 넘어간다. */
const DUE_BATCH = 100;
const DAY_MS = 86_400_000;
/** 이보다 오래 밀린 청구가 있으면 청구 작업이 제대로 돌지 않는 것으로 보고 경고한다. */
const OVERDUE_ALERT_MS = 2 * DAY_MS;
/**
 * 해지를 예약한 주문이 토스에 없다는 답을 믿기까지 기다리는 시간. 마지막 청구 요청은 늦어도 예약한 직후에 나가고,
 * 그 요청을 보낸 함수(최대 60초)와 토스 승인(최대 60초)이 끝나고도 넉넉히 남는다.
 */
const NOT_FOUND_SETTLE_MS = 30 * 60_000;

/** 카드 변경 주소에 넣는 값. 빌링키는 추측할 수 없는 문자열이라 해시에서 되돌릴 수 없다. */
const cardTicket = (billingKey: string) => createHash("sha256").update(`card-change:${billingKey}`).digest("hex").slice(0, 32);

/**
 * 가입 주소에 넣는 값. 등록하거나 해지하면 행이 갱신돼 달라진다. 상태만 비교하면 해지 → 재개 → 해지처럼
 * 같은 상태로 돌아온 경우를 놓친다.
 */
const registrationTicket = (sub: BillingSubscription) =>
  createHash("sha256").update(`register:${sub.customerKey}:${sub.updatedAt}`).digest("hex").slice(0, 32);

export function summarize(sub: BillingSubscription | null): BillingSummary {
  return {
    status: sub?.status ?? "none",
    billing: sub?.billing ?? null,
    cardLabel: sub?.cardLabel ?? null,
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    nextChargeAt: sub?.nextChargeAt ?? null,
    amount: sub?.billing && sub.nextChargeAt ? chargeAmount(sub.billing) : null,
    pending: !!sub?.pendingOrderId,
    cancelRequested: !!sub?.cancelRequestedAt,
    trialAvailable: TRIAL_DAYS > 0 && !sub?.trialUsed,
  };
}

export function createBillingService(deps: BillingDeps) {
  const { store, toss } = deps;

  /**
   * Pro 를 켤 때 at 은 구독을 읽거나 바꾸기 전의 시각이다. 그 뒤에 환불이 먼저 반영됐으면
   * 플랜을 내린 시각이 더 늦으므로, 뒤늦게 도착한 Pro 가 환불을 덮지 않는다.
   */
  async function setPlan(userId: string, tier: PlanTier, at: Date) {
    const ok = await deps.setPlan(userId, tier, at).catch(() => false);
    if (!ok) console.error(`[billing] 플랜 반영 실패 (user=${userId}, tier=${tier})`);
    return ok;
  }

  const dropKey = (card: StoredCard) => discardBillingKey(toss, card);

  /**
   * 포트원은 서버에 오기 전에 빌링키를 발급한다. 등록을 받지 않고 끝낼 때 카카오페이에 남지 않게 지운다.
   * 주소의 값은 누구나 바꿀 수 있어 본인 키인지 조회로 확인한다. 같은 주소를 두 번 열면 이미 저장된 키가 오므로, 다시 읽어 다를 때만 지운다.
   */
  async function dropUnused(userId: string, { authKey, customerKey }: { authKey: string; customerKey: string }) {
    if (toss.provider !== "portone") return;
    try {
      const issued = await toss.issueBillingKey(authKey, customerKey, LOOKUP);
      if (!issued.ok) return;
      const current = await store.get(userId);
      const card = { billingKey: issued.data.billingKey, cardLabel: cardLabelOf(issued.data) };
      if (current && current.billingKey !== card.billingKey) await dropKey(card);
    } catch {
      console.warn(`[billing] 쓰지 않는 빌링키를 정리하지 못했어요 (user=${userId})`);
    }
  }

  /** 읽었을 때와 상태·카드·청구 시각이 같고 진행 중인 청구가 없을 때만 바꾼다. */
  function unchanged(sub: BillingSubscription): UpdateGuard {
    return { pendingOrderId: null, status: sub.status, billingKey: sub.billingKey, nextChargeAt: sub.nextChargeAt };
  }

  const isApproved = (payment: TossPayment | null | undefined, orderId: string) =>
    payment?.orderId === orderId && ["DONE", "PARTIAL_CANCELED", "CANCELED"].includes(payment.status);

  /** 주문번호로 조회한다. missing 은 토스에 그런 결제가 없다는 답이고, 처음 요청이 아직 처리 중이어도 나온다. */
  async function lookupOrder(orderId: string): Promise<
    { kind: "approved"; payment: TossPayment } | { kind: "failed"; status: string } | { kind: "missing" } | { kind: "unknown"; reason: string }
  > {
    const lookup = await toss.paymentByOrderId(orderId, LOOKUP);
    if (lookup.ok) {
      if (isApproved(lookup.data, orderId)) return { kind: "approved", payment: lookup.data };
      const status = lookup.data?.orderId === orderId ? lookup.data.status : "invalid_payment";
      return ["ABORTED", "EXPIRED"].includes(status) ? { kind: "failed", status } : { kind: "unknown", reason: status };
    }
    if (lookup.kind === "unknown") return { kind: "unknown", reason: lookup.reason };
    const missing = lookup.status === 404 && lookup.code === "NOT_FOUND_PAYMENT";
    return missing ? { kind: "missing" } : { kind: "unknown", reason: lookup.code };
  }

  /**
   * 해지를 예약한 주문의 결과를 조회로만 확인한다. 처음 요청이 토스에 닿지 않았다면 다시 보내는 것이 새 청구가 된다.
   * 어제 만든 주문도 예약 직전에 다시 보냈을 수 있어, 결제가 없다는 답은 주문과 예약 시각에서 모두 충분히 지나야 믿는다.
   */
  async function settleReserved(orderId: string, createdAt: string | undefined, reservedAt: string): Promise<Settled> {
    const found = await lookupOrder(orderId);
    if (found.kind === "approved") return found;
    if (found.kind === "failed") return { kind: "declined", code: found.status, message: "" };
    const now = deps.now().getTime();
    const created = createdAt ? Date.parse(createdAt) : now;
    if (found.kind === "missing" && now - Math.max(created, Date.parse(reservedAt)) >= NOT_FOUND_SETTLE_MS) {
      return { kind: "declined", code: "NOT_FOUND_PAYMENT", message: "" };
    }
    const reason = found.kind === "missing" ? "NOT_FOUND_PAYMENT" : found.reason;
    const days = Math.floor((now - created) / DAY_MS);
    if (days >= 1) console.error(`[billing] 해지를 예약한 결제의 결과를 ${days}일째 확인하지 못했어요. 결제사에서 확인하세요 (order=${orderId}, ${reason})`);
    else console.warn(`[billing] 해지를 예약한 결제의 결과 확인 필요 (order=${orderId}, ${reason})`);
    return { kind: "unknown" };
  }

  /**
   * 다시 보내도 안전하다고 보장되지 않는 결제사(포트원 멱등키는 3시간만 보관)에서 결과를 잃은 주문을 조회로만 확인한다. 다시 보내면 두 번 결제될 수 있다.
   * 충분히 지났는데도 결제가 없으면 처음 요청이 처리되지 않은 것이라 주문을 놓고 다음 실행에서 새로 청구한다.
   * 재가입 즉시 청구는 정기 청구가 아니라 다시 할 차례가 없으므로 실패로 끝낸다.
   */
  async function settleByLookup(orderId: string, createdAt: string | undefined, renewing: boolean): Promise<Settled> {
    const found = await lookupOrder(orderId);
    if (found.kind === "approved") return found;
    if (found.kind === "failed") return { kind: "declined", code: found.status, message: "" };
    const waited = createdAt ? deps.now().getTime() - Date.parse(createdAt) : 0;
    if (found.kind !== "missing" || waited < NOT_FOUND_SETTLE_MS) return { kind: "unknown" };
    const missing = { code: "NOT_FOUND_PAYMENT", message: "" };
    return renewing ? { kind: "retry", merchant: false, ...missing } : { kind: "declined", ...missing };
  }

  /**
   * 승인 응답을 승인·고객 거절·다시 시도·모름으로 나눈다.
   * resumed: 예전에 보낸 주문을 다시 물었다. 처음 요청이 승인됐을 수 있으므로 어떤 응답이든 조회로 확인하고,
   * 확실한 답이 아니면 모름으로 두어 새 주문으로 두 번 청구하지 않는다.
   * - 멱등키 재요청은 승인 당시의 응답을 그대로 돌려줘 그사이 취소됐는지 알려 주지 않는다.
   * - 키 오류나 일시적인 거절은 이번 요청만 막힌 것이라 처음 요청의 결과가 아니다.
   * - 카드 거절도 멱등키가 만료된 뒤의 새 응답일 수 있다.
   */
  async function settle(result: TossResult<TossPayment>, orderId: string, resumed: boolean): Promise<Settled> {
    if (result.ok) {
      if (!isApproved(result.data, orderId)) return { kind: "unknown" };
      if (!resumed) return { kind: "approved", payment: result.data };
      const current = await toss.paymentByKey(result.data.paymentKey, LOOKUP);
      return current.ok && isApproved(current.data, orderId) ? { kind: "approved", payment: current.data } : { kind: "unknown" };
    }

    const rejection = result.kind === "rejected" ? classifyRejection(result.code) : null;
    const unknown: Settled = { kind: "unknown", halt: rejection === "merchant" };
    const declined: Settled | null = result.kind === "rejected" && (rejection === "declined" || rejection === "lookup")
      ? { kind: "declined", code: result.code, message: result.message }
      : null;
    if (!resumed && rejection !== "lookup") {
      if (result.kind === "unknown") return unknown;
      return declined ?? { kind: "retry", code: result.code, message: result.message, merchant: rejection === "merchant" };
    }

    const found = await lookupOrder(orderId);
    if (found.kind === "approved") return found;
    if (found.kind === "failed") return declined ?? { kind: "declined", code: found.status, message: "" };
    // 결제가 없다는 답은 거절 응답과 함께일 때만 확실하다. 다른 응답이면 처음 요청이 아직 처리 중일 수 있다.
    if (found.kind === "missing" && declined) return declined;
    if (unknown.halt) console.error(`[billing] 결제사 키·계약을 확인하세요. 청구 작업을 멈춰요 (order=${orderId})`);
    return unknown;
  }

  /**
   * 구독 하나를 청구한다. 선점에 실패하면 busy, 결과를 모르면 unknown(pending_order_id 유지).
   * 결제 기록만 남기고, 구독 반영은 호출부가 상황(정기 청구/즉시 청구)에 맞게 한다.
   */
  async function charge(sub: BillingSubscription, timeoutMs: number): Promise<ChargeOutcome> {
    let { billing } = sub;
    if (!billing || !sub.billingKey) return { kind: "busy" };
    let amount = chargeAmount(billing);
    const resumed = sub.pendingOrderId !== null;
    const orderId = sub.pendingOrderId ?? deps.newOrderId();
    if (!resumed && !(await store.update(sub.userId, { pendingOrderId: orderId }, unchanged(sub)))) return { kind: "busy" };
    // 앞선 실행이 주문번호만 남기고 끊겼을 수 있어 다시 물을 때도 기록부터 확인한다.
    const logged = await store.logPayment({ orderId, userId: sub.userId, billing, amount }).then(() => true, () => false);
    if (!logged) {
      // 주문을 놓으면 옛 목록을 든 다른 실행이 그 주문을 청구할 수 있다. 붙잡아 두고 다음 실행이 같은 주문으로 한다.
      console.error(`[billing] 청구 기록 실패로 청구하지 않아요 (order=${orderId})`);
      return { kind: "unknown" };
    }
    // 그사이 가격이 바뀌었어도 처음 기록한 금액으로 묻는다. 기록과 승인 금액이 다르면 환불을 반영할 수 없다.
    const stored = resumed ? await store.payment(orderId) : null;
    if (stored) ({ amount, billing } = stored);
    const customerEmail = await store.email(sub.userId).catch(() => undefined);

    // 보내기 직전에 다시 읽는다. 다른 실행이 이 주문을 마무리했거나 그사이 해지를 예약했으면 보내지 않는다.
    // 이 조회와 요청 사이에 들어온 예약은 막지 못하지만, 승인되면 기간 끝에 해지하도록 반영된다(applyResult).
    const current = await store.get(sub.userId);
    if (current?.pendingOrderId !== orderId || current.billingKey !== sub.billingKey) return { kind: "busy" };
    const reservedAt = current.cancelRequestedAt;
    const outcome = reservedAt
      ? await settleReserved(orderId, stored?.createdAt, reservedAt)
      : resumed && toss.idempotentCharge === false
      ? await settleByLookup(orderId, stored?.createdAt, isRenewing(sub.status))
      : await settle(await toss.chargeBillingKey({
          billingKey: sub.billingKey,
          customerKey: sub.customerKey,
          amount,
          orderId,
          orderName: orderName(billing),
          customerEmail,
        }, { timeoutMs }), orderId, resumed);
    if (outcome.kind === "unknown") {
      if (!reservedAt) console.warn(`[billing] 청구 결과 확인 필요 (order=${orderId})`);
      return outcome;
    }
    if (outcome.kind !== "approved") {
      await store.finishPayment(orderId, { status: "failed", code: outcome.code, message: outcome.message })
        .catch(() => console.error(`[billing] 실패 기록 실패 (order=${orderId})`));
      if (outcome.kind === "declined") return { kind: "declined", orderId, code: outcome.code, message: outcome.message };
      const level = outcome.merchant ? "청구 작업을 멈춰요. 결제사 키·계약을 확인하세요" : "다음 실행에서 다시 시도해요";
      console.error(`[billing] 결제사 거절 ${outcome.code}: ${level} (order=${orderId})`);
      return { kind: "retry", orderId, code: outcome.code, merchant: outcome.merchant };
    }
    if (outcome.payment.totalAmount !== amount) {
      // 기록과 다른 금액으로 Pro 를 열거나 다시 청구하지 않는다. 주문을 붙잡아 두고 사람이 확인한다.
      console.error(`[billing] 승인 금액이 기록과 달라요. 결제사에서 직접 확인하세요 (order=${orderId}, ${outcome.payment.totalAmount})`);
      return { kind: "unknown" };
    }
    const patch = afterChargeSuccess(sub, billing, deps.now());
    const recorded = await store.finishPayment(orderId, {
      status: "done",
      paymentKey: outcome.payment.paymentKey,
      approvedAt: outcome.payment.approvedAt,
      periodEnd: patch.currentPeriodEnd ?? null,
      receiptUrl: receiptUrlOf(outcome.payment),
    }).then(() => true, () => false);
    if (!recorded) {
      // 구독에 먼저 반영하면 나중에 이 결제를 환불할 근거가 없다. 주문을 붙잡아 두고 다음 실행에서 마저 한다.
      console.error(`[billing] 승인 기록 실패 (order=${orderId})`);
      return { kind: "unknown" };
    }
    // 겹친 실행이 먼저 기록했으면 그 기간을 따른다. 환불은 결제와 구독의 기간 끝이 같은지로 현재 결제를 알아본다.
    const { periodEnd } = (await store.payment(orderId)) ?? {};
    if (periodEnd) patch.currentPeriodEnd = patch.nextChargeAt = new Date(periodEnd).toISOString();
    if (outcome.payment.status === "DONE") return { kind: "paid", orderId, patch };

    // 승인 뒤 우리가 반영하기 전에 취소됐다. 취소부터 기록하고, 전액이면 구독도 여기서 끝난다.
    const refund = await reconcileOrder(deps, orderId, LOOKUP);
    if (refund.kind !== "applied" && refund.kind !== "unchanged") {
      console.error(`[billing] 취소된 결제를 반영하지 못했어요: ${refund.kind} (order=${orderId})`);
      return { kind: "unknown" };
    }
    return refund.full ? { kind: "refunded" } : { kind: "paid", orderId, patch };
  }

  /**
   * 발급받은 카드를 조건부로 저장한다. 저장하지 못했으면 새 빌링키를 토스에서 지운다.
   * 같은 등록 주소가 겹쳐 열리면 두 요청이 같은 빌링키를 받는다. 다른 요청이 이미 저장한 키는 지우지 않는다(duplicate).
   */
  async function saveCard(
    sub: BillingSubscription,
    patch: SubscriptionPatch & { billingKey: string; cardLabel: string | null },
    guard: UpdateGuard,
  ): Promise<{ kind: "saved" } | { kind: "duplicate" | "lost"; current: BillingSubscription | null }> {
    const updated = await store.update(sub.userId, patch, guard).catch(() => null);
    if (updated) return { kind: "saved" };
    let current: BillingSubscription | null;
    try {
      current = await store.get(sub.userId);
    } catch {
      // 저장됐는지 알 수 없다. 저장된 카드를 지우는 것보다 쓰지 않는 키가 토스에 남는 편이 낫다.
      console.warn(`[billing] 카드 저장 여부 확인 실패 (user=${sub.userId})`);
      return { kind: "lost", current: null };
    }
    // 오류(null)가 났는데 새 키가 들어 있으면 저장은 됐고 응답만 잃은 것이다.
    if (current?.billingKey === patch.billingKey) return updated === null ? { kind: "saved" } : { kind: "duplicate", current };
    await dropKey(patch);
    return { kind: "lost", current };
  }

  /**
   * 청구 결과를 구독에 반영한다. 해지를 예약했으면 normal 대신 reserved 로 바꿔 결과와 해지가 한 번에 저장된다.
   * 읽은 뒤에 예약했으면 조건에 걸려 저장되지 않으므로 다시 읽고 바꾼다. 다른 실행이 먼저 반영했으면 null.
   */
  async function applyResult(sub: BillingSubscription, orderId: string, normal: SubscriptionPatch, reserved: SubscriptionPatch) {
    let { cancelRequestedAt } = sub;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const patch = cancelRequestedAt ? reserved : normal;
      if (await store.update(sub.userId, patch, { pendingOrderId: orderId, cancelRequestedAt })) return patch;
      const current = await store.get(sub.userId);
      if (current?.pendingOrderId !== orderId) return null;
      cancelRequestedAt = current.cancelRequestedAt;
    }
    return null;
  }

  /**
   * 승인된 결제를 구독에 반영하고 Pro 를 켠다. already: 겹친 실행이 이미 반영했다.
   * 해지를 예약했으면 상태가 canceled 가 되고 카드도 지운다.
   */
  async function applyPaid(sub: BillingSubscription, orderId: string, patch: SubscriptionPatch): Promise<BillingStatus | "already" | "failed"> {
    const at = deps.now();
    const saved = await applyResult(sub, orderId, patch, afterReservedSuccess(patch));
    if (saved) {
      await setPlan(sub.userId, "pro", at);
      if (saved.billingKey === null) await dropKey(sub);
      return saved.status ?? sub.status;
    }
    const current = await store.get(sub.userId);
    const applied = (current?.status === "active" || current?.status === "canceled") && !!current.currentPeriodEnd && !!patch.currentPeriodEnd
      && Date.parse(current.currentPeriodEnd) === Date.parse(patch.currentPeriodEnd);
    if (!applied) console.error(`[billing] 승인됐지만 구독에 반영하지 못했어요. 결제를 확인하세요 (order=${orderId})`);
    return applied ? "already" : "failed";
  }

  type RenewResult = "paid" | "failed" | "expired" | "unknown" | "busy" | "retry" | "halt"
    /** 직전 결제가 환불됐는지 확인하지 못해 청구하지 않았다. */
    | "deferred";

  /** 웹훅을 놓치거나 중간에 끊겨 구독에 반영하지 못한 전액 환불을 마무리한다. 마친 건수를 돌려준다. */
  async function finishRefunds(expired: () => boolean): Promise<number> {
    let finished = 0;
    for (const orderId of await store.unappliedRefunds(REFUND_BATCH)) {
      if (expired()) break;
      const result = await reconcileOrder(deps, orderId, LOOKUP);
      if (result.kind === "applied" || result.kind === "unchanged") {
        finished += 1;
        continue;
      }
      console.error(`[billing] 남은 환불을 반영하지 못했어요: ${result.kind} (order=${orderId})`);
      // 토스가 답하지 않으면 나머지도 기다리기만 한다.
      if (result.kind === "toss_unavailable") break;
    }
    return finished;
  }

  /**
   * 정기 청구 직전에 마지막 결제가 토스에서 전액 취소됐는지 확인한다. clear 일 때만 청구한다.
   * 확인하지 못했으면 청구하지 않는다. 늦게 청구하는 것은 되돌릴 수 있지만 환불한 사람을 다시 청구하면 안 된다.
   * 기간이 끝난 뒤에 환불한 결제는 웹훅으로 받았을 때와 같이 지난 결제로 보고 청구를 이어 간다(reconcile.ts).
   */
  async function checkLastPayment(sub: BillingSubscription): Promise<"clear" | "expired" | "deferred" | "halt"> {
    const last = await store.lastPaid(sub.userId);
    // 이미 반영을 마친 환불은 그때 구독을 이어 가기로 정한 것이다.
    if (!last || last.refundAppliedAt) return "clear";
    if (isForeignPayment(toss, last)) {
      // 결제사를 바꾼 뒤 결제 수단도 새로 등록한 사람이다. 지난 결제는 여기서 조회할 수 없어 기록만 본다.
      if (last.refundedAmount === last.amount) return "deferred";
      console.warn(`[billing] 직전 결제가 다른 결제사 것이라 환불됐는지 조회하지 못했어요 (order=${last.orderId})`);
      return "clear";
    }
    const result = await reconcileOrder(deps, last.orderId, LOOKUP);
    if (result.kind === "unchanged" || result.kind === "applied") {
      if (result.kind === "applied" && result.pro === "ended") return "expired";
      if (!result.canceling) return "clear";
      console.warn(`[billing] 직전 결제의 취소가 끝나지 않아 청구를 미뤄요 (order=${last.orderId})`);
      return "deferred";
    }
    console.error(`[billing] 직전 결제가 환불됐는지 확인하지 못해 청구를 미뤄요: ${result.kind} (order=${last.orderId})`);
    return result.kind === "toss_unavailable" && classifyRejection(result.reason) === "merchant" ? "halt" : "deferred";
  }

  /** 청구 작업 한 건과 결과 반영. */
  async function renew(sub: BillingSubscription): Promise<RenewResult> {
    if (isForeignCard(toss, sub)) {
      // 지금 결제사에 없다는 답은 결제되지 않았다는 뜻이 아니다. 주문을 놓거나 새로 청구하지 않는다.
      const order = sub.pendingOrderId ? `, 결과를 모르는 주문 ${sub.pendingOrderId}` : "";
      console.error(`[billing] 다른 결제사에서 만든 구독이라 청구하지 않아요. 직접 확인하세요 (user=${sub.userId}${order})`);
      return "deferred";
    }
    // 이미 보낸 주문은 결과부터 확인한다.
    if (!sub.pendingOrderId) {
      const checked = await checkLastPayment(sub);
      if (checked !== "clear") return checked;
    }
    const outcome = await charge(sub, CRON_CHARGE_TIMEOUT_MS);
    if (outcome.kind === "unknown" && outcome.halt) return "halt";
    if (outcome.kind === "busy" || outcome.kind === "unknown") return outcome.kind;
    if (outcome.kind === "refunded") return "expired";
    if (outcome.kind === "paid") {
      const applied = await applyPaid(sub, outcome.orderId, outcome.patch);
      if (applied === "already") return "busy";
      return applied === "failed" ? "unknown" : "paid";
    }

    // 결제되지 않았다. 해지를 예약했으면 다시 청구하지 않고 여기서 해지한다.
    const now = deps.now();
    const reserved = afterReservedFailure(sub, now);
    const normal = outcome.kind === "retry"
      ? { pendingOrderId: null } // 선점만 풀고 다음 실행에서 새 주문으로 다시 한다.
      : isRenewing(sub.status)
        ? afterChargeFailure(sub, now).patch
        : reserved; // 재가입 즉시 청구의 결과를 뒤늦게 확인했다. 정기 청구가 아니므로 재시도 없이 카드만 지운다.
    const saved = await applyResult(sub, outcome.orderId, normal, reserved);
    // 카드 삭제는 늦어질 수 있어 플랜부터 내린다.
    if (saved?.planOffAt) await turnOffPro(deps, sub.userId, saved.planOffAt);
    if (saved?.billingKey === null) await dropKey(sub);
    if (outcome.kind === "retry") return outcome.merchant ? "halt" : "retry";
    if (!saved) return "unknown";
    return saved.status === "expired" ? "expired" : "failed";
  }

  /**
   * 청구해 봤지만 결제되지 않은 구독의 유예가 지났으면 Pro 를 끝낸다. 구독을 만료했으면 true.
   * - 결과를 모르는 주문이 있으면 주문과 구독은 두고 플랜만 내린다. 나중에 승인되면 그때의 시각으로 다시 켜진다.
   * - 이 기간의 첫 청구를 오늘 했으면(청구 작업이 며칠 멈췄다가 다시 돈 경우) 한 번 더 청구해 본 뒤에 끝낸다.
   * - 직전 결제를 확인하지 못해 미룬 청구(deferred)는 해 본 기록이 남지 않는다. 그 이유만으로 만료하지 않고 플랜만 내린다.
   * planOffAt 은 유예가 끝난 시각으로 고정한다. 매일 다시 내려도 그 뒤에 다른 경로로 받은 Pro 를 덮지 않는다.
   */
  async function endGrace(before: BillingSubscription, deferred: boolean): Promise<boolean> {
    const now = deps.now();
    if (!before.currentPeriodEnd || !isRenewing(before.status) || isEntitled(before, now)) return false;
    // 청구 결과가 방금 반영됐으므로 다시 읽는다.
    const sub = await store.get(before.userId);
    if (!sub?.currentPeriodEnd || !isRenewing(sub.status) || isEntitled(sub, now)) return false;
    // 기록 시각은 DB 시계라 하루 여유를 둔다. 같은 구독의 앞 기간 결제는 한 달 전이라 섞이지 않는다.
    const first = await store.firstAttemptAt(sub.userId, new Date(Date.parse(sub.currentPeriodEnd) - DAY_MS));
    const tried = !!first && now.getTime() - Date.parse(first) >= RETRY_DELAY_MS;
    if (!tried && !deferred) return false;

    const expire = tried && !sub.pendingOrderId;
    const patch = expire ? afterGrace(sub.currentPeriodEnd) : { planOffAt: graceEnd(sub.currentPeriodEnd) };
    // 그사이 다른 실행이 새로 청구하거나 결과를 반영했으면 그쪽에 맡긴다.
    if (!(await store.update(sub.userId, patch, { ...unchanged(sub), pendingOrderId: sub.pendingOrderId }))) return false;
    if (patch.planOffAt) await turnOffPro(deps, sub.userId, patch.planOffAt);
    console.warn(`[billing] 유예가 지나 ${expire ? "구독을 만료했어요" : "플랜만 내리고 청구는 계속 확인해요"} (user=${sub.userId})`);
    if (expire) await dropKey(sub);
    return expire;
  }

  return {
    /** 카드 등록창을 열기 전. 고객 키를 만들고 체험 여부와 첫 청구 시각을 알려 준다. */
    async prepare(account: BillingAccount, billing: CheckoutBilling): Promise<PrepareResult> {
      const sub = (await store.get(account.userId)) ?? (await store.create(account.userId, deps.newCustomerKey()));
      if (isRenewing(sub.status)) return { ok: false, reason: "already_subscribed" };
      const now = deps.now();
      const resuming = sub.status === "canceled" && isEntitled(sub, now);
      if (account.tier === "pro" && !resuming) return { ok: false, reason: "already_pro" };
      const plan = planRegistration(sub, billing, now);
      return {
        ok: true,
        customerKey: sub.customerKey,
        ticket: registrationTicket(sub),
        trial: plan.patch.status === "trialing",
        amount: chargeAmount(billing),
        firstChargeAt: plan.chargeNow ? null : plan.patch.nextChargeAt ?? null,
      };
    },

    /**
     * 카드 등록창에서 돌아온 뒤. authKey 를 빌링키로 바꾸고 체험·재개·즉시 청구 중 하나를 한다.
     * 토스는 같은 authKey 에 앞서 발급한 빌링키를 돌려준다. 응답을 잃은 가입을 이어 가는 데 쓰지만, 해지하며 지운
     * 카드도 다시 받게 되므로 등록을 시작한 뒤 구독이 달라졌으면(ticket) 발급하지 않는다.
     */
    async confirm(
      account: BillingAccount,
      /** ticket 이 null 이면 값을 넣기 전에 만든 옛 주소다. */
      input: { authKey: string; customerKey: string; billing: CheckoutBilling; ticket: string | null },
    ): Promise<ConfirmResult> {
      const sub = await store.get(account.userId);
      if (!sub || sub.customerKey !== input.customerKey) return { ok: false, reason: "customer_mismatch" };
      const unused = async <T extends ConfirmResult>(result: T) => {
        await dropUnused(sub.userId, input);
        return result;
      };
      if (isRenewing(sub.status)) return unused({ ok: false, reason: "already_subscribed" });
      if (sub.pendingOrderId) return unused({ ok: false, reason: "pending" });
      // 옛 주소는 등록한 적이 없는 계정만 받는다. 등록한 적이 있으면 해지한 뒤 다시 열린 주소일 수 있다.
      const fresh = input.ticket === null ? sub.status === "none" : input.ticket === registrationTicket(sub);
      // 구독 중이 아닌데 카드가 있으면 재가입이 카드를 저장하고 청구하기 전이다. 같은 등록이면(같은 카드를 돌려받으면) 이어서 한다.
      if (!fresh && !sub.billingKey) return unused({ ok: false, reason: "registration_closed" });

      const issued = await toss.issueBillingKey(input.authKey, input.customerKey, { timeoutMs: CONFIRM_ISSUE_TIMEOUT_MS });
      if (!issued.ok) {
        // 같은 주소를 먼저 연 요청이 그사이 등록을 마쳤을 수 있다.
        const current = await store.get(sub.userId).catch(() => null);
        if (current && isRenewing(current.status)) return { ok: false, reason: "already_subscribed" };
        return issued.kind === "rejected"
          ? { ok: false, reason: "card_rejected", code: issued.code, message: issued.message }
          : { ok: false, reason: "toss_unavailable" };
      }
      const card = { billingKey: issued.data.billingKey, cardLabel: cardLabelOf(issued.data) };
      if (!fresh && card.billingKey !== sub.billingKey) {
        await dropKey(card);
        return { ok: false, reason: "registration_closed" };
      }
      const plan = planRegistration(sub, input.billing, deps.now());
      const guard: UpdateGuard = { pendingOrderId: null, status: sub.status, billingKey: sub.billingKey, updatedAt: sub.updatedAt };

      const at = deps.now();
      const saved = await saveCard(sub, { ...plan.patch, ...card, cancelRequestedAt: null }, guard);
      if (saved.kind === "duplicate") {
        // 겹쳐 열린 다른 요청이 먼저 등록했다. 그 요청이 아직 청구하고 있으면 결과를 기다린다.
        return { ok: false, reason: saved.current && isRenewing(saved.current.status) ? "already_subscribed" : "pending" };
      }
      if (saved.kind === "lost") return { ok: false, reason: "store_error" };
      if (!plan.chargeNow) {
        await setPlan(sub.userId, "pro", at);
        return { ok: true, status: plan.patch.status ?? sub.status };
      }

      // 체험을 이미 쓴 재가입: 지금 청구하고, 실패하면 카드를 지운다.
      const charging = { ...sub, ...plan.patch, ...card };
      const outcome = await charge(charging, CONFIRM_CHARGE_TIMEOUT_MS);
      if (outcome.kind === "refunded") return { ok: false, reason: "charge_failed", code: "CANCELED_PAYMENT", message: "" };
      if (outcome.kind === "paid") {
        const applied = await applyPaid(charging, outcome.orderId, outcome.patch);
        // 청구는 됐다. pending_order_id 가 남아 있으면 다음 청구 작업이 같은 주문으로 반영한다.
        if (applied === "failed") return { ok: false, reason: "pending" };
        return { ok: true, status: applied === "already" ? "active" : applied };
      }
      if (outcome.kind === "declined" || outcome.kind === "retry") {
        await store.update(sub.userId, afterReservedFailure(charging, deps.now()), { pendingOrderId: outcome.orderId });
        await dropKey(card);
        return outcome.kind === "declined"
          ? { ok: false, reason: "charge_failed", code: outcome.code, message: outcome.message }
          : { ok: false, reason: "toss_unavailable" };
      }
      // 결과를 모르면 pending_order_id 가 남아 다음 청구 작업이 같은 주문으로 다시 확인한다.
      // 확인되기 전에는 Pro 를 열지 않는다(상태를 바꾸지 않음).
      return { ok: false, reason: "pending" };
    },

    /** 카드 변경창을 열기 전. 청구를 이어 가는 구독만 바꿀 수 있다. */
    async prepareCardChange(userId: string): Promise<CardPrepareResult> {
      const sub = await store.get(userId);
      if (!sub?.billingKey || !isRenewing(sub.status)) return { ok: false, reason: "not_subscribed" };
      if (sub.pendingOrderId) return { ok: false, reason: "payment_in_progress" };
      return { ok: true, customerKey: sub.customerKey, ticket: cardTicket(sub.billingKey) };
    },

    /**
     * 카드 변경창에서 돌아온 뒤. 카드만 바꾸고 상태·결제일·체험·실패 횟수는 그대로 둔다. 여기서 청구하지 않는다.
     * 새 키를 저장한 뒤에 기존 키를 지우고, 저장하지 못하면 새 키를 지워 기존 카드를 계속 쓴다.
     */
    async changeCard(userId: string, input: { authKey: string; customerKey: string; ticket: string }): Promise<CardChangeResult> {
      const sub = await store.get(userId);
      if (!sub || sub.customerKey !== input.customerKey) return { ok: false, reason: "customer_mismatch" };
      const old = sub.billingKey;
      const unused = async <T extends CardChangeResult>(result: T) => {
        await dropUnused(userId, input);
        return result;
      };
      if (!old || !isRenewing(sub.status)) return unused({ ok: false, reason: "not_subscribed" });
      if (cardTicket(old) !== input.ticket) return unused({ ok: false, reason: "already_changed" });
      if (sub.pendingOrderId) return unused({ ok: false, reason: "payment_in_progress" });
      const changedSince = (current: BillingSubscription | null) =>
        !!current?.billingKey && isRenewing(current.status) && current.billingKey !== old;

      const issued = await toss.issueBillingKey(input.authKey, input.customerKey, { timeoutMs: CONFIRM_ISSUE_TIMEOUT_MS, once: true });
      if (!issued.ok) {
        // 같은 주소를 먼저 연 요청이 authKey 를 쓰고 변경까지 마쳤을 수 있다.
        if (changedSince(await store.get(userId).catch(() => null))) return { ok: false, reason: "already_changed" };
        return issued.kind === "rejected"
          ? { ok: false, reason: "card_rejected", code: issued.code, message: issued.message }
          : { ok: false, reason: "toss_unavailable" };
      }
      const { billingKey } = issued.data;
      if (billingKey === old) return { ok: true };

      const guard: UpdateGuard = { pendingOrderId: null, status: sub.status, billingKey: old };
      const saved = await saveCard(sub, { billingKey, cardLabel: cardLabelOf(issued.data) }, guard);
      if (saved.kind === "saved") {
        await dropKey(sub);
        return { ok: true };
      }
      const { current } = saved;
      if (saved.kind === "duplicate" || changedSince(current)) return { ok: false, reason: "already_changed" };
      if (!current) return { ok: false, reason: "store_error" };
      if (!isRenewing(current.status)) return { ok: false, reason: "not_subscribed" };
      // 그사이 청구가 시작됐거나 끝났다.
      const charging = !!current.pendingOrderId || current.status !== sub.status;
      return { ok: false, reason: charging ? "payment_in_progress" : "store_error" };
    },

    /**
     * 해지. 빌링키를 지우고 기간 끝까지 Pro 를 유지한다.
     * 결과를 모르는 청구가 있으면(재가입 즉시 청구 포함) 해지를 예약하고, 청구 작업이 결과에 맞춰 해지한다.
     */
    async cancel(userId: string): Promise<CancelResult> {
      // 읽은 뒤 카드가 바뀌었거나 청구 결과가 반영됐으면 다시 읽고 판단한다.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const sub = await store.get(userId);
        if (sub?.pendingOrderId) {
          if (sub.cancelRequestedAt) return { ok: true, summary: summarize(sub) };
          const reservation = { cancelRequestedAt: deps.now().toISOString() };
          if (!(await store.update(userId, reservation, { pendingOrderId: sub.pendingOrderId, cancelRequestedAt: null }))) continue;
          return { ok: true, summary: summarize({ ...sub, ...reservation }) };
        }
        if (!sub || !isRenewing(sub.status)) return { ok: false, reason: "not_subscribed" };
        const { patch } = afterCancel(sub, deps.now());
        if (!(await store.update(userId, patch, { pendingOrderId: null, status: sub.status, billingKey: sub.billingKey }))) continue;
        if (patch.planOffAt) await turnOffPro(deps, userId, patch.planOffAt);
        await dropKey(sub);
        return { ok: true, summary: summarize({ ...sub, ...patch }) };
      }
      return { ok: false, reason: "payment_in_progress" };
    },

    /**
     * 화면용 상태. Pro 여야 하는데 플랜 반영이 빠졌으면 여기서 채운다.
     * 내리는 쪽은 청구·해지·만료 경로에서만 한다(다른 경로로 받은 Pro 를 지우지 않게).
     */
    async status(account: BillingAccount): Promise<BillingSummary> {
      const at = deps.now();
      const sub = await store.get(account.userId);
      if (sub && account.tier !== "pro" && isEntitled(sub, at)) await setPlan(account.userId, "pro", at);
      return summarize(sub);
    },

    /**
     * 결과를 모르는 주문을 웹훅을 받은 김에 조회로 마무리한다. 청구를 다시 보내는 결제사에서는 하지 않는다.
     * 그 주문을 보낸 요청이 아직 돌고 있어도 된다. 결과는 pending_order_id 가 그 주문일 때 한 번만 반영된다.
     */
    async settlePending(orderId: string): Promise<void> {
      if (toss.idempotentCharge !== false) return;
      const payment = await store.payment(orderId);
      const sub = payment?.userId ? await store.get(payment.userId) : null;
      if (sub?.pendingOrderId === orderId) await renew(sub);
    },

    /** 하루 한 번. 해지 기간이 끝난 구독을 만료하고, 앞서 내리지 못한 플랜과 환불을 마무리하고, 청구할 구독을 청구하고, 유예가 지나도록 결제되지 않은 구독을 끝낸다. */
    async runDue({ budgetMs = CRON_BUDGET_MS }: { budgetMs?: number } = {}) {
      const started = Date.now();
      const counts = { paid: 0, failed: 0, expired: 0, unknown: 0, busy: 0, retry: 0, ended: 0, refunded: 0, skipped: 0, errors: 0, halted: false };
      const now = deps.now();

      for (const sub of await store.ending(now, DUE_BATCH)) {
        try {
          let { planOffAt } = sub;
          if (sub.status === "canceled") {
            const patch = afterPeriodEnd(sub, now);
            if (!(await store.update(sub.userId, patch, { pendingOrderId: null, status: "canceled" }))) continue;
            planOffAt = patch.planOffAt ?? null;
          }
          if (!planOffAt) continue;
          if (await turnOffPro(deps, sub.userId, planOffAt)) counts.ended += 1;
          else counts.errors += 1;
        } catch (error) {
          counts.errors += 1;
          console.error(`[billing] 만료 처리 실패 (user=${sub.userId})`, error);
        }
      }

      // 환불된 구독은 청구할 목록에서 빠지도록 목록을 읽기 전에 끝낸다. 실패해도 청구 직전에 다시 확인한다.
      const refundUntil = Math.min(budgetMs, Date.now() - started + REFUND_BUDGET_MS);
      try {
        counts.refunded = await finishRefunds(() => Date.now() - started > refundUntil);
      } catch (error) {
        counts.errors += 1;
        console.error("[billing] 남은 환불을 읽지 못했어요", error);
      }

      const due = await store.due(now, DUE_BATCH);
      const overdue = due.filter((sub) => sub.nextChargeAt && now.getTime() - new Date(sub.nextChargeAt).getTime() > OVERDUE_ALERT_MS);
      if (overdue.length) console.error(`[billing] 이틀 넘게 밀린 청구 ${overdue.length}건 — 청구 작업이 제대로 도는지 확인하세요`);

      for (const [index, sub] of due.entries()) {
        // 함수 시간 안에 끝내지 못할 것 같으면 다음 실행으로 넘긴다.
        if (counts.halted || Date.now() - started > budgetMs) {
          counts.skipped = due.length - index;
          break;
        }
        try {
          const result = await renew(sub);
          if (result === "halt") {
            counts.retry += 1;
            counts.halted = true;
          } else {
            // 유예는 청구해 본 다음에 따진다. 키 문제로 멈췄거나 차례가 오지 않은 구독은 끝내지 않는다.
            const unpaid = result === "failed" || result === "retry" || result === "unknown" || result === "deferred";
            const ended = unpaid && await endGrace(sub, result === "deferred");
            counts[ended ? "expired" : result === "deferred" ? "retry" : result] += 1;
          }
        } catch (error) {
          counts.errors += 1;
          console.error(`[billing] 청구 처리 실패 (user=${sub.userId})`, error);
        }
      }
      if (counts.skipped) console.warn(`[billing] 이번 실행에서 ${counts.skipped}건을 다음 실행으로 넘겨요`);
      return counts;
    },
  };
}

export type BillingService = ReturnType<typeof createBillingService>;
