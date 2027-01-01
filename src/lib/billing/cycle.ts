// Pro 자동결제의 상태 전이. DB·결제사 호출 없이 계산만 한다(서버 서비스와 테스트가 공유).
//
// 상태
// - none      고객 키만 있고 카드가 없다.
// - trialing  카드를 등록하고 무료 체험 중이다. 체험이 끝나는 시각에 첫 청구를 한다.
// - active    청구에 성공했다. 기간이 끝나는 시각에 다음 청구를 한다.
// - past_due  청구에 실패했다. 하루 뒤 다시 청구하고, 실패가 쌓이면 만료한다. 그동안 Pro 는 유지한다.
// - canceled  해지했다. 빌링키는 지웠고 기간이 끝나면 만료한다.
// - expired   Pro 가 끝났다.
import { PRO_PRICE, TRIAL_DAYS } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";

export const BILLING_STATUSES = ["none", "trialing", "active", "past_due", "canceled", "expired"] as const;
export type BillingStatus = (typeof BILLING_STATUSES)[number];

export interface BillingSubscription {
  userId: string;
  customerKey: string;
  billing: CheckoutBilling | null;
  status: BillingStatus;
  billingKey: string | null;
  cardLabel: string | null;
  trialUsed: boolean;
  /** Pro 를 유지하는 끝 시각(ISO). */
  currentPeriodEnd: string | null;
  /** 다음 청구 시각(ISO). null 이면 청구하지 않는다. */
  nextChargeAt: string | null;
  failedCount: number;
  /** 결과를 아직 반영하지 못한 청구의 주문번호. */
  pendingOrderId: string | null;
  /**
   * Pro 가 끝난 시각(ISO). 프로필의 플랜을 아직 내리지 못했을 때만 값이 있고 내리면 비운다.
   * 이 시각보다 늦게 바뀐 플랜(재가입, 다른 경로로 받은 Pro)은 내리지 않는다.
   */
  planOffAt: string | null;
  /**
   * 청구 결과를 확인하는 동안 해지를 예약한 시각(ISO). pendingOrderId 가 있을 때만 값이 있고,
   * 결과를 반영하는 같은 갱신에서 해지까지 하고 비운다.
   */
  cancelRequestedAt: string | null;
  /** 행이 마지막으로 바뀐 시각. DB 트리거가 갱신할 때마다 새로 적으므로 그사이 달라졌는지 알아보는 값으로만 쓴다. */
  updatedAt: string;
}

/** 화면에 보내는 구독 상태. 빌링키와 고객 키는 빼고 보낸다. */
export interface BillingSummary {
  status: BillingStatus;
  billing: CheckoutBilling | null;
  cardLabel: string | null;
  currentPeriodEnd: string | null;
  nextChargeAt: string | null;
  amount: number | null;
  /** 결과를 아직 확인하지 못한 청구가 있다. */
  pending: boolean;
  /** 확인이 끝나면 해지하도록 예약했다. */
  cancelRequested: boolean;
  /** 무료 체험을 쓴 적이 없다. false 면 카드를 등록하는 즉시 청구한다. */
  trialAvailable: boolean;
}

export type SubscriptionPatch = Partial<Omit<BillingSubscription, "userId" | "customerKey" | "updatedAt">>;

/** 이 횟수만큼 연달아 청구에 실패하면 만료한다. */
export const MAX_CHARGE_FAILURES = 3;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KST = 9 * HOUR;
/**
 * 실패 후 다시 청구할 때까지의 간격. 청구 작업은 하루 한 번이고 실행 시각이 조금씩 흔들리므로
 * 24시간으로 잡으면 다음 날 실행이 몇 초 일찍 시작될 때 이틀 뒤로 밀린다.
 */
export const RETRY_DELAY_MS = 20 * HOUR;
/**
 * 기간이 끝난 뒤에도 Pro 를 인정하는 여유. 재시도가 모두 끝나는 시간보다 넉넉하게 둔다.
 * 결제가 계속 미뤄져도(일시 거절, 결과를 모름) 이 이상 결제 없이 Pro 가 이어지지 않게 하는 상한이기도 하다.
 * 청구 작업이 그 청구를 해 본 뒤에 끝낸다(service.ts 의 endGrace).
 */
export const GRACE_MS = (MAX_CHARGE_FAILURES + 1) * DAY;

/** 유예까지 끝나는 시각(ISO). 이때부터는 결제 없이 Pro 를 주지 않는다. */
export function graceEnd(currentPeriodEnd: string): string {
  return new Date(Date.parse(currentPeriodEnd) + GRACE_MS).toISOString();
}

/** 청구를 이어 가는 상태. 이 상태에서는 새로 카드를 등록할 수 없다. */
export function isRenewing(status: BillingStatus): boolean {
  return status === "trialing" || status === "active" || status === "past_due";
}

/**
 * 지금 Pro 를 누려야 하는지. 해지했어도 기간이 남았으면 Pro 다.
 * 청구를 이어 가는 상태라도 기간이 끝나고 여유(GRACE_MS)까지 지났으면 Pro 가 아니다.
 */
export function isEntitled(sub: Pick<BillingSubscription, "status" | "currentPeriodEnd">, now: Date): boolean {
  if (!sub.currentPeriodEnd) return false;
  const end = new Date(sub.currentPeriodEnd).getTime();
  if (isRenewing(sub.status)) return end + GRACE_MS > now.getTime();
  return sub.status === "canceled" && end > now.getTime();
}

/**
 * 한국 시간 기준 같은 날짜로 한 주기 뒤. 그 달에 없는 날짜는 마지막 날로 맞춘다.
 * 예: 1월 31일 → 2월 28일(윤년 29일), 연간 2월 29일 → 이듬해 2월 28일.
 */
export function addPeriod(from: Date, billing: CheckoutBilling): Date {
  const local = new Date(from.getTime() + KST);
  const day = local.getUTCDate();
  local.setUTCDate(1);
  local.setUTCMonth(local.getUTCMonth() + (billing === "year" ? 12 : 1));
  const last = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
  local.setUTCDate(Math.min(day, last));
  return new Date(local.getTime() - KST);
}

export function chargeAmount(billing: CheckoutBilling): number {
  return PRO_PRICE[billing];
}

export function orderName(billing: CheckoutBilling): string {
  return billing === "year" ? "Dayflow Pro 연간" : "Dayflow Pro 월간";
}

/** 주문번호이자 포트원 결제 번호(paymentId). 유추할 수 없는 무작위 값이다. */
export function newOrderId(): string {
  return "pro_" + crypto.randomUUID().replaceAll("-", "");
}

/** 결제사에 알리는 고객 번호. 빌링키 주인을 확인하는 데 쓰므로 유추할 수 없는 무작위 값이다. */
export function newCustomerKey(): string {
  return crypto.randomUUID();
}

export type RegistrationPlan =
  | { chargeNow: false; patch: SubscriptionPatch }
  | { chargeNow: true; patch: SubscriptionPatch };

/**
 * 카드 등록 직후에 할 일.
 * - 해지했지만 기간이 남았으면 그 끝에 청구한다(체험·청구 없이 재개).
 * - 체험을 쓴 적이 없으면 체험을 시작하고 체험이 끝날 때 청구한다.
 * - 그 밖에는 지금 바로 청구해야 한다. 상태는 청구 결과로 정한다.
 */
export function planRegistration(sub: BillingSubscription, billing: CheckoutBilling, now: Date): RegistrationPlan {
  const end = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
  const base: SubscriptionPatch = { billing, failedCount: 0 };
  if (sub.status === "canceled" && end && end > now) {
    return { chargeNow: false, patch: { ...base, status: "active", nextChargeAt: end.toISOString() } };
  }
  if (!sub.trialUsed && TRIAL_DAYS > 0) {
    const trialEnd = new Date(now.getTime() + TRIAL_DAYS * DAY).toISOString();
    return {
      chargeNow: false,
      patch: { ...base, status: "trialing", trialUsed: true, currentPeriodEnd: trialEnd, nextChargeAt: trialEnd },
    };
  }
  return { chargeNow: true, patch: base };
}

/**
 * 청구에 성공한 뒤. 밀린 재시도로 늦게 성공해도 원래 결제일을 유지하고,
 * 해지·만료 뒤 다시 시작하면 오늘부터 센다.
 */
export function afterChargeSuccess(sub: BillingSubscription, billing: CheckoutBilling, now: Date): SubscriptionPatch {
  const previous = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
  // 체험·정기 청구는 원래 결제일을 잇는다. 해지·만료 뒤 다시 시작하면 남은 날이 없으므로 오늘부터다.
  const start = isRenewing(sub.status) && previous && previous.getTime() > now.getTime() - GRACE_MS ? previous : now;
  let end = addPeriod(start, billing);
  if (end <= now) end = addPeriod(now, billing);
  const iso = end.toISOString();
  return { status: "active", billing, currentPeriodEnd: iso, nextChargeAt: iso, failedCount: 0, pendingOrderId: null, planOffAt: null };
}

/** 정기 청구에 실패한 뒤. 다음 날 청구 작업에서 다시 시도하고, 실패가 쌓이면 만료한다. */
export function afterChargeFailure(sub: BillingSubscription, now: Date): { expired: boolean; patch: SubscriptionPatch } {
  const failedCount = sub.failedCount + 1;
  if (failedCount >= MAX_CHARGE_FAILURES) {
    return {
      expired: true,
      patch: {
        status: "expired", failedCount, nextChargeAt: null, billingKey: null, cardLabel: null, pendingOrderId: null,
        planOffAt: now.toISOString(),
      },
    };
  }
  return {
    expired: false,
    patch: { status: "past_due", failedCount, nextChargeAt: new Date(now.getTime() + RETRY_DELAY_MS).toISOString(), pendingOrderId: null },
  };
}

/**
 * 환불로 구독을 바로 끝낸다. 해지와 달리 남은 기간도 없앤다.
 * currentPeriodEnd 는 남긴다. 처리가 중간에 끊겼을 때 어느 결제의 기간이었는지 알아보는 데 쓰고,
 * expired 에서는 Pro 로 보지 않는다.
 */
export function afterRefund(now: Date): SubscriptionPatch {
  return {
    status: "expired", nextChargeAt: null, billingKey: null, cardLabel: null, failedCount: 0, pendingOrderId: null,
    cancelRequestedAt: null, planOffAt: now.toISOString(),
  };
}

/** 해지한 구독의 기간이 끝난 뒤. 청구 작업이 늦게 돌아도 Pro 는 기간이 끝난 때 끝난 것으로 본다. */
export function afterPeriodEnd(sub: BillingSubscription, now: Date): SubscriptionPatch {
  return { status: "expired", planOffAt: sub.currentPeriodEnd ?? now.toISOString() };
}

/** 유예가 끝날 때까지 결제하지 못한 구독. 청구 작업이 늦게 돌아도 Pro 는 유예가 끝난 때 끝난 것으로 본다. */
export function afterGrace(currentPeriodEnd: string): SubscriptionPatch {
  return { status: "expired", nextChargeAt: null, billingKey: null, cardLabel: null, planOffAt: graceEnd(currentPeriodEnd) };
}

/** 해지. 기간이 남았으면 끝까지 Pro, 결제가 밀린 상태면 바로 끝낸다. */
export function afterCancel(sub: BillingSubscription, now: Date): { endsNow: boolean; patch: SubscriptionPatch } {
  const end = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
  const keep = sub.status !== "past_due" && !!end && end > now;
  return {
    endsNow: !keep,
    patch: {
      status: keep ? "canceled" : "expired", nextChargeAt: null, billingKey: null, cardLabel: null, failedCount: 0,
      ...(keep ? {} : { planOffAt: now.toISOString() }),
    },
  };
}

/** 해지를 예약한 청구가 승인된 뒤. 결제한 기간은 그대로 주고 다음 청구 없이 그 끝에 해지한다. */
export function afterReservedSuccess(paid: SubscriptionPatch): SubscriptionPatch {
  return { ...paid, status: "canceled", nextChargeAt: null, billingKey: null, cardLabel: null, cancelRequestedAt: null };
}

/**
 * 해지를 예약한 청구가 결제되지 않은 것으로 정해진 뒤. 다시 청구하지 않고 지금 해지한 것과 같게 한다.
 * 재가입 즉시 청구였으면 이미 끝난 구독이라 등록한 카드만 지운다.
 */
export function afterReservedFailure(sub: BillingSubscription, now: Date): SubscriptionPatch {
  return {
    ...(isRenewing(sub.status) ? afterCancel(sub, now).patch : { billingKey: null, cardLabel: null }),
    pendingOrderId: null, cancelRequestedAt: null,
  };
}
