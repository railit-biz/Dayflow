import "server-only";
// 결제사에서 취소된 결제를 DB·구독·플랜에 반영한다. 웹훅과 운영자 스크립트, 청구 작업이 같이 쓴다.
//
// - 전달받은 본문은 믿지 않고 주문번호로 결제사에 다시 조회한 Payment 만 반영한다.
// - 취소는 transactionKey 로 한 번만 남고, 합계는 DB 가 기록에서 다시 계산한다.
// - 전액 환불의 구독·플랜 처리는 끝낸 뒤 refund_applied_at 에 적는다. 중간에 끊기면 비어 있으므로
//   다시 불렀을 때 나머지를 마저 하고, 끝낸 뒤에는 그사이 새로 시작한 구독을 건드리지 않는다.
import { afterRefund } from "./cycle";
import type { BillingDeps, RefundEntry, StoredPayment } from "./service";
import { discardBillingKey, receiptUrlOf, type CallOptions, type GatewayPayment } from "./gateway";

export type RefundDeps = Pick<BillingDeps, "store" | "gateway" | "setPlan" | "now">;

/**
 * 끝난 구독의 Pro 를 끈다. planOffAt 은 구독을 끝내면서 함께 저장한 시각이다.
 * 실패하면 planOffAt 이 남아 다음 청구 작업이 같은 시각으로 다시 한다. 플랜은 더 늦은 변경이 이기므로
 * 그사이 재가입했거나 다른 경로로 받은 Pro 는 내리지 않는다.
 */
export async function turnOffPro(deps: Pick<BillingDeps, "store" | "setPlan">, userId: string, planOffAt: string): Promise<boolean> {
  if (!(await deps.setPlan(userId, "free", new Date(planOffAt)).catch(() => false))) {
    console.error(`[billing] Pro 종료 반영 실패. 다음 청구 작업이 다시 해요 (user=${userId})`);
    return false;
  }
  await deps.store.update(userId, { planOffAt: null }, { planOffAt })
    .catch(() => console.warn(`[billing] Pro 종료 완료 기록 실패. 다음 청구 작업이 다시 확인해요 (user=${userId})`));
  return true;
}

export type MismatchReason =
  /** 결제사에 없는 결제. 테스트·라이브 키를 바꿔 쓴 경우가 많다. */
  | "not_found"
  | "order_id"
  | "payment_key"
  | "amount"
  /** 우리가 실패로 기록한 주문이 결제사에는 승인·취소로 남아 있다. */
  | "status"
  /** 취소 목록이 잘못됐거나 합계가 총액 - 잔액과 다르다. */
  | "cancels";

/** 반영하지 못한 이유. */
export type ReconcileFailure =
  | { kind: "unknown_order" }
  /** 승인 결과를 아직 DB 에 반영하지 못했다. 진행 중인 요청이나 다음 청구 작업이 마무리한다. */
  | { kind: "payment_pending" }
  | { kind: "gateway_unavailable"; reason: string }
  | { kind: "mismatch"; reason: MismatchReason }
  /** 환불은 기록했지만 다른 청구가 진행 중이라 구독을 아직 끝내지 못했다. */
  | { kind: "charge_in_progress" }
  /** 환불은 기록했지만 구독이나 플랜을 바꾸지 못했다. */
  | { kind: "apply_failed"; step: "subscription" | "plan" }
  | { kind: "store_error" };

/** canceling: 받아들여졌지만 끝나지 않은 취소가 있다. 아직 환불로 기록하지 않는다. */
export type ReconcileResult =
  | ReconcileFailure
  /** 이미 모두 반영돼 있다. 취소가 없는 결제도 여기에 든다. */
  | { kind: "unchanged"; refundedAmount: number; full: boolean; canceling?: boolean }
  /** pro: ended 면 이 환불로 Pro 를 끝냈다. kept 면 구독과 플랜을 건드리지 않았다. */
  | { kind: "applied"; refundedAmount: number; full: boolean; pro: "ended" | "kept"; canceling?: boolean };

/** 나중에 다시 부르면 달라질 수 있는 결과인지. 웹훅은 true 면 5xx 로 답해 재전송을 받는다. */
export function shouldRetry(result: ReconcileResult): boolean {
  return ["payment_pending", "gateway_unavailable", "charge_in_progress", "apply_failed", "store_error"].includes(result.kind);
}

export interface Inspection {
  payment: StoredPayment;
  remote: GatewayPayment;
  refunds: RefundEntry[];
  /** 결제사 기준으로 취소된 금액의 합. */
  canceled: number;
}

const APPROVED = ["DONE", "PARTIAL_CANCELED", "CANCELED"];

/** 끝난 취소만 골라 금액과 식별자를 확인한다. 합계가 총액 - 잔액과 다르면 null. */
function readCancels(remote: GatewayPayment): Pick<Inspection, "refunds" | "canceled"> | null {
  if (!APPROVED.includes(remote.status)) return { refunds: [], canceled: 0 };
  const refunds = (remote.cancels ?? [])
    .filter((cancel) => cancel.cancelStatus === "DONE")
    .map((cancel): RefundEntry => ({
      transactionKey: cancel.transactionKey,
      amount: cancel.cancelAmount,
      reason: cancel.cancelReason ?? null,
      canceledAt: cancel.canceledAt,
    }));
  const valid = refunds.every((refund) =>
    typeof refund.transactionKey === "string" && refund.transactionKey !== ""
    && Number.isInteger(refund.amount) && refund.amount > 0
    && !Number.isNaN(Date.parse(refund.canceledAt)));
  const canceled = refunds.reduce((sum, refund) => sum + refund.amount, 0);
  return valid && remote.balanceAmount === remote.totalAmount - canceled ? { refunds, canceled } : null;
}

/** 우리 결제와 결제사 결제를 읽어 같은 결제인지 확인한다. 아무것도 쓰지 않는다. */
export async function inspectOrder(deps: RefundDeps, orderId: string, options?: CallOptions): Promise<Inspection | ReconcileFailure> {
  const { store, gateway } = deps;
  let payment = await store.payment(orderId);
  if (!payment) return { kind: "unknown_order" };
  if (payment.status === "pending") {
    const sub = payment.userId ? await store.get(payment.userId) : null;
    if (sub?.pendingOrderId === orderId) return { kind: "payment_pending" };
    // 승인 기록은 pending_order_id 를 비우기 전에 남긴다. 위의 두 조회 사이에 끝났을 수 있어 다시 읽는다.
    // 그래도 pending 이면 청구 도중 탈퇴한 경우처럼 마무리할 쪽이 없는 결제다.
    payment = await store.payment(orderId);
    if (!payment) return { kind: "unknown_order" };
  }

  const lookup = await gateway.paymentByOrderId(orderId, options);
  if (!lookup.ok) {
    if (lookup.kind === "unknown") return { kind: "gateway_unavailable", reason: lookup.reason };
    return lookup.status === 404 ? { kind: "mismatch", reason: "not_found" } : { kind: "gateway_unavailable", reason: lookup.code };
  }
  const remote = lookup.data;
  const mismatch = (reason: MismatchReason): ReconcileFailure => {
    console.error(`[billing] 결제사의 결제와 기록이 달라요: ${reason} (order=${orderId})`);
    return { kind: "mismatch", reason };
  };
  if (!remote || remote.orderId !== orderId) return mismatch("order_id");
  if (payment.paymentKey ? remote.paymentKey !== payment.paymentKey : payment.status === "done" || !remote.paymentKey) {
    return mismatch("payment_key");
  }
  if (remote.totalAmount !== payment.amount) return mismatch("amount");
  const cancels = readCancels(remote);
  if (!cancels) return mismatch("cancels");
  if (payment.status === "failed" && cancels.canceled > 0) return mismatch("status");
  if (payment.status === "failed" && APPROVED.includes(remote.status)) {
    console.error(`[billing] 실패로 기록한 주문이 결제사에는 승인돼 있어요. 확인하고 환불하세요 (order=${orderId})`);
  }
  return { payment, remote, ...cancels };
}

export const isFailure = (value: Inspection | ReconcileFailure): value is ReconcileFailure => "kind" in value;

type EndResult = "ended" | "kept" | Extract<ReconcileFailure, { kind: "charge_in_progress" | "apply_failed" }>;

/**
 * 환불된 결제로 산 이용 기간이 아직 쓰이고 있으면 구독을 끝낸다.
 * refundedAt: 환불한 시각. 기간이 끝난 뒤에 환불한 결제는 지난 결제라 Pro 를 끄지 않는다.
 */
async function endSubscription(deps: RefundDeps, payment: StoredPayment, refundedAt: Date): Promise<EndResult> {
  const { store } = deps;
  const periodEnd = payment.periodEnd ? Date.parse(payment.periodEnd) : null;
  const finish = async <T extends EndResult>(result: T) => {
    await store.markRefundApplied(payment.orderId, deps.now());
    return result;
  };

  // 읽은 뒤 해지·재개·청구가 끼어들면 다시 읽고 판단한다.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const sub = payment.userId ? await store.get(payment.userId) : null;
    if (!sub) return finish("kept");
    // 플랜 변경 시각은 구독을 읽은 뒤, 바꾸기 전에 잡는다. 앞선 청구의 Pro 보다 늦고 뒤따르는 재가입의 Pro 보다 이르다.
    const at = deps.now();
    // 이 결제의 승인을 구독에 아직 반영하지 못했다. 여기서 비우면 그 청구의 조건부 갱신은 실패해 Pro 를 켜지 못한다.
    const own = sub.pendingOrderId === payment.orderId;
    const current = own || (
      periodEnd !== null && sub.currentPeriodEnd !== null
      && Date.parse(sub.currentPeriodEnd) === periodEnd && refundedAt.getTime() < periodEnd
    );
    if (!current) return finish("kept");
    // 다음 기간의 청구가 진행 중이면 그 주문번호를 지우지 않는다. 결과가 정해진 뒤 다시 판단한다.
    if (sub.pendingOrderId && !own) return { kind: "charge_in_progress" };

    // 앞선 실행이 구독까지 끝냈으면 플랜만 마저 내린다. 그사이 재가입하려고 등록한 카드를 지우지 않는다.
    // planOffAt 이 비어 있으면 플랜도 이미 내렸으므로, 그 뒤에 다른 경로로 받은 Pro 를 건드리지 않는다.
    const ended = sub.status === "expired" && !own;
    const patch = afterRefund(at);
    if (!ended) {
      const guard = { pendingOrderId: sub.pendingOrderId, status: sub.status, billingKey: sub.billingKey, nextChargeAt: sub.nextChargeAt };
      if (!(await store.update(sub.userId, patch, guard))) continue;
    }
    const planOffAt = ended ? sub.planOffAt : patch.planOffAt;
    const off = !planOffAt || await turnOffPro(deps, sub.userId, planOffAt);
    // 카드 삭제는 늦어질 수 있어 플랜을 내린 뒤에 한다.
    if (!ended) await discardBillingKey(deps.gateway, sub);
    return off ? finish("ended") : { kind: "apply_failed", step: "plan" };
  }
  return { kind: "apply_failed", step: "subscription" };
}

/** 주문 하나의 취소를 반영한다. 몇 번을 불러도 결과가 같고, 예외를 던지지 않는다. */
export async function reconcileOrder(deps: RefundDeps, orderId: string, options?: CallOptions): Promise<ReconcileResult> {
  const { store } = deps;
  try {
    const seen = await inspectOrder(deps, orderId, options);
    if (isFailure(seen)) return seen;
    const { payment, remote, refunds } = seen;
    const waiting = remote.cancels?.some((cancel) => cancel.cancelStatus === "REQUESTED") ? { canceling: true } : {};
    if (!refunds.length) return { kind: "unchanged", refundedAmount: payment.refundedAmount, full: false, ...waiting };

    if (payment.status === "pending") {
      await store.finishPayment(orderId, {
        status: "done",
        paymentKey: remote.paymentKey,
        approvedAt: remote.approvedAt,
        periodEnd: null,
        receiptUrl: receiptUrlOf(remote),
      });
    }
    const { refundedAmount, refundedAt, added } = await store.recordRefunds(orderId, refunds);
    const full = refundedAmount === payment.amount;
    if (!full || payment.refundAppliedAt || !refundedAt) {
      return added > 0 ? { kind: "applied", refundedAmount, full, pro: "kept", ...waiting } : { kind: "unchanged", refundedAmount, full, ...waiting };
    }
    const pro = await endSubscription(deps, payment, new Date(refundedAt));
    return typeof pro === "string" ? { kind: "applied", refundedAmount, full, pro } : pro;
  } catch (error) {
    console.error(`[billing] 환불 반영 실패 (order=${orderId})`, error);
    return { kind: "store_error" };
  }
}

/** 일부만 환불하고 Pro 를 끝낼 때. 환불을 먼저 reconcileOrder 로 반영한 뒤 부른다. 다시 불러도 된다. */
export async function endProAfterPartialRefund(deps: RefundDeps, orderId: string): Promise<ReconcileResult> {
  try {
    const payment = await deps.store.payment(orderId);
    if (!payment) return { kind: "unknown_order" };
    if (payment.status !== "done" || !payment.refundedAmount || !payment.refundedAt) return { kind: "mismatch", reason: "status" };
    const base = { refundedAmount: payment.refundedAmount, full: payment.refundedAmount === payment.amount };
    if (payment.refundAppliedAt) return { kind: "unchanged", ...base };
    const pro = await endSubscription(deps, payment, new Date(payment.refundedAt));
    return typeof pro === "string" ? { kind: "applied", ...base, pro } : pro;
  } catch (error) {
    console.error(`[billing] 환불 뒤 Pro 종료 실패 (order=${orderId})`, error);
    return { kind: "store_error" };
  }
}
