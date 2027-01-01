// 환불 금액 계산. DB·결제사 호출 없이 계산만 한다.
//
// 약관 6장: 결제한 날부터 7일 안에 요청하면 환불한다. 결제 뒤 Pro 를 쓰지 않았으면 전액,
// 썼으면 이용한 날만큼 뺀다. 날짜는 모두 한국 날짜로 센다.
const DAY = 86_400_000;
const KST = 9 * 3_600_000;

/** 결제한 다음 날을 1일로 센다. 7일째 되는 날(한국 시간) 끝까지 받는다. */
export const REFUND_WINDOW_DAYS = 7;

const kstDay = (at: Date) => Math.floor((at.getTime() + KST) / DAY);

export interface RefundInput {
  /** 결제 금액. */
  amount: number;
  /** 이미 취소된 금액. */
  refunded: number;
  approvedAt: Date;
  /** 이 결제로 산 이용 기간의 끝. */
  periodEnd: Date;
  now: Date;
  /** 결제 뒤 Pro 를 썼는지. */
  used: boolean;
}

export interface RefundQuote {
  /** 결제한 날부터 지난 날 수. 결제한 날이면 0. */
  daysSincePaid: number;
  withinWindow: boolean;
  /** 이용한 날. 결제한 날과 오늘을 모두 센다. */
  usedDays: number;
  /** 결제한 날부터 이용 기간이 끝날 때까지의 날 수. */
  periodDays: number;
  /** 뺄 금액. 원 단위로 버려 고객에게 유리하게 맞춘다. */
  deduction: number;
  /** 이 결제에서 돌려줘야 할 총액. 이미 환불한 금액을 포함한다. */
  refundTotal: number;
  /**
   * 지금 더 환불할 금액. 총액에서 이미 환불한 금액을 뺀다.
   * 응답을 놓치고 다시 실행해도 앞서 환불한 만큼 줄어들어 두 번 환불하지 않는다.
   */
  refundNow: number;
  /** 아직 취소하지 않은 금액. */
  remaining: number;
}

export function quoteRefund({ amount, refunded, approvedAt, periodEnd, now, used }: RefundInput): RefundQuote {
  const paidDay = kstDay(approvedAt);
  const daysSincePaid = Math.max(0, kstDay(now) - paidDay);
  const periodDays = Math.max(1, kstDay(periodEnd) - paidDay);
  const usedDays = Math.min(daysSincePaid + 1, periodDays);
  const deduction = used ? Math.floor((amount * usedDays) / periodDays) : 0;
  const refundTotal = amount - deduction;
  return {
    daysSincePaid,
    withinWindow: daysSincePaid <= REFUND_WINDOW_DAYS,
    usedDays,
    periodDays,
    deduction,
    refundTotal,
    refundNow: Math.max(0, refundTotal - refunded),
    remaining: amount - refunded,
  };
}

/**
 * 취소 요청의 멱등키. 취소가 처리되면 남은 금액이 달라지므로, 같은 키로 다시 부르는 건
 * 앞선 요청이 처리되지 않았거나 결과를 모를 때뿐이다.
 */
export function refundIdempotencyKey(orderId: string, remaining: number, amount: number): string {
  return `refund_${orderId}_${remaining}_${amount}`;
}
