// 결제 화면 문구. 상태를 문장으로 바꾸는 계산만 한다(PC·모바일·테스트가 공유).
import { BILLING_LABEL, TRIAL_DAYS, formatPrice, pricePerPeriodLabel } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";
import { isRenewing, type BillingSummary } from "./cycle";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric",
});

/** 청구는 한국 날짜 기준이라 기기 시간대와 상관없이 한국 날짜로 보여 준다. */
export function billingDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export interface BillingView {
  tone: "normal" | "alert";
  title: string;
  lines: string[];
  /** cancel 이면 카드도 바꿀 수 있다. reserve 는 결제 결과를 확인하는 중이라 해지 예약만 된다. */
  action: "cancel" | "reserve" | "resume" | null;
}

const RESERVED_OUTCOME = "결제되지 않았으면 바로 해지하고, 결제됐으면 그 기간이 끝날 때 해지해요.";

/** 구독 상태와 할 수 있는 일. 무료 상태에서 재가입 결제를 확인하는 중에도 쓴다. 자동결제로 산 Pro 가 아니면 null. */
export function describeBilling(summary: BillingSummary): BillingView | null {
  const { status, billing, cardLabel, currentPeriodEnd, nextChargeAt, amount } = summary;
  const card = cardLabel ? [`결제 카드 ${cardLabel}`] : [];
  const next = nextChargeAt && amount !== null
    ? [`${billingDate(nextChargeAt)}에 ${formatPrice(amount)} 결제 예정`]
    : [];
  const plan = billing ? `${BILLING_LABEL[billing]} 구독` : "구독";

  if (summary.pending) {
    if (summary.cancelRequested) {
      return { tone: "normal", title: "해지를 예약했어요", lines: ["결제 결과를 확인하고 있어요.", RESERVED_OUTCOME, ...card], action: null };
    }
    const locked = isRenewing(status) ? ["이중 결제를 막기 위해 확인이 끝날 때까지 카드는 바꿀 수 없어요."] : [];
    return { tone: "normal", title: "결제 결과를 확인하고 있어요", lines: ["하루 안에 자동으로 반영돼요.", ...locked, ...card], action: "reserve" };
  }
  if (status === "trialing") return { tone: "normal", title: `${plan} · 무료 체험 중`, lines: [...next, ...card], action: "cancel" };
  if (status === "active") return { tone: "normal", title: plan, lines: [...next, ...card], action: "cancel" };
  if (status === "past_due") {
    const retry = nextChargeAt ? [`카드를 바꾸면 바로 결제되지 않고, ${billingDate(nextChargeAt)}에 새 카드로 다시 결제해요.`] : [];
    return {
      tone: "alert",
      title: "결제하지 못했어요",
      lines: ["카드 한도나 잔액을 확인해 주세요. 하루에 한 번 다시 결제하고, 계속 실패하면 무료 플랜으로 바뀌어요.", ...retry, ...card],
      action: "cancel",
    };
  }
  if (status === "canceled" && currentPeriodEnd) {
    return { tone: "normal", title: "해지했어요", lines: [`${billingDate(currentPeriodEnd)}까지 Pro를 쓸 수 있고, 더 결제되지 않아요.`], action: "resume" };
  }
  return null;
}

/** 해지 확인 문구. */
export function cancelNotice({ status, currentPeriodEnd, pending }: BillingSummary): string {
  if (pending) return `결제 결과를 확인하고 있어서 해지를 예약해 둘게요. ${RESERVED_OUTCOME}`;
  return status === "past_due" || !currentPeriodEnd
    ? "해지하면 바로 무료 플랜으로 바뀌고 더 결제되지 않아요."
    : `해지해도 ${billingDate(currentPeriodEnd)}까지 Pro를 쓸 수 있고, 그 뒤로는 결제되지 않아요.`;
}

/** 탈퇴 전 구독 안내. 자동결제가 이어지거나 결제를 확인하는 중이 아니면(조회하지 못했을 때 포함) null. */
export function deletionNotice(summary: BillingSummary | null): string | null {
  if (!summary) return null;
  const lost = "탈퇴하면 Pro의 남은 기간도 사라지고";
  if (summary.pending) {
    const card = summary.cancelRequested
      ? "예약한 해지가 끝난 뒤 탈퇴해 주세요."
      : "먼저 해지를 예약하고, 결제 확인이 끝난 뒤 탈퇴해 주세요.";
    return `${lost}, 확인 중인 결제 말고는 더 결제되지 않아요. 토스에 등록된 카드까지 지우려면 ${card}`;
  }
  return isRenewing(summary.status)
    ? `${lost} 더 결제되지 않아요. 토스에 등록된 카드까지 지우려면 먼저 구독을 해지해 주세요.`
    : null;
}

/** 결제 전에 보여 줄 조건. 체험을 이미 썼으면 바로 결제된다는 걸 분명히 적는다. */
export function checkoutTerms(billing: CheckoutBilling, trial: boolean): { button: string; terms: string } {
  const price = pricePerPeriodLabel(billing);
  return trial
    ? {
        button: `${TRIAL_DAYS}일 무료 체험 시작`,
        terms: `카드를 등록해도 지금은 결제되지 않아요. ${TRIAL_DAYS}일 체험이 끝나면 ${price} 자동 결제돼요. 언제든 해지할 수 있어요.`,
      }
    : {
        button: `${price} 결제하기`,
        terms: `카드를 등록하면 바로 결제되고, 그 뒤로 ${price} 자동 결제돼요. 언제든 해지할 수 있어요.`,
      };
}

/** 업그레이드 안내 한 줄. 이 계정이 체험을 쓸 수 있다고 확인됐을 때만 무료 체험을 약속한다. */
export function proOffer(price: string, summary: BillingSummary | null): string {
  return TRIAL_DAYS > 0 && summary?.trialAvailable === true ? `${TRIAL_DAYS}일 무료 체험 · ${price}` : price;
}

export const isCardWindowCanceled = (code: string) => code === "USER_CANCEL" || code === "PAY_PROCESS_CANCELED";

/** 카드 등록·결제 실패 안내. 주소에 붙어 온 message 는 누구나 바꿀 수 있어 화면에 쓰지 않는다. */
export function failureMessage(code: string): string {
  if (isCardWindowCanceled(code)) return "카드 등록을 취소했어요. 결제되지 않았어요.";
  switch (code) {
    case "REJECT_CARD_PAYMENT":
    case "NOT_ENOUGH_BALANCE":
    case "EXCEED_MAX_DAILY_PAYMENT_COUNT":
    case "EXCEED_MAX_PAYMENT_AMOUNT":
      return "카드 한도나 잔액이 부족해 결제하지 못했어요.";
    case "INVALID_CARD_EXPIRATION":
    case "INVALID_CARD_NUMBER":
    case "INVALID_STOPPED_CARD":
    case "INVALID_CARD_LOST_OR_STOLEN":
      return "쓸 수 없는 카드예요. 카드 정보를 확인하거나 다른 카드로 시도해 주세요.";
    case "NOT_CONFIGURED":
      return "결제 준비 중이에요. 곧 열릴 예정이에요.";
    case "REGISTRATION_CLOSED":
      return "이미 끝난 카드 등록이라 구독은 그대로예요. 카드를 등록하려면 처음부터 다시 시작해 주세요.";
    case "CUSTOMER_MISMATCH":
      return "카드 등록을 시작한 계정과 로그인한 계정이 달라요. 다시 시도해 주세요.";
    default:
      return "카드를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

export const CARD_CHANGED = "결제 카드를 바꿨어요. 다음 결제일부터 새 카드로 결제돼요.";

/** 카드 변경 실패 안내. 사용자가 등록창을 닫았으면 알릴 것이 없어 null. */
export function cardChangeFailure(code: string): string | null {
  if (isCardWindowCanceled(code)) return null;
  switch (code) {
    case "NOT_SUBSCRIBED":
      return "구독을 해지했거나 이용이 끝나서 카드를 바꿀 수 없어요.";
    case "PAYMENT_IN_PROGRESS":
      return "결제를 처리하고 있어서 지금은 카드를 바꿀 수 없어요. 잠시 후 다시 시도해 주세요.";
    // 저장 응답을 받지 못해 바뀌었는지 모를 수 있다.
    case "STORE_ERROR":
      return "카드를 바꿨는지 확인하지 못했어요. 결제 카드를 확인하고 다시 시도해 주세요.";
    case "INVALID_CARD_EXPIRATION":
    case "INVALID_CARD_NUMBER":
    case "INVALID_STOPPED_CARD":
    case "INVALID_CARD_LOST_OR_STOLEN":
    case "CUSTOMER_MISMATCH":
    case "NOT_CONFIGURED":
      return `${failureMessage(code)} 기존 카드는 그대로예요.`;
    default:
      return "새 카드를 등록하지 못했어요. 기존 카드는 그대로예요. 잠시 후 다시 시도해 주세요.";
  }
}
