"use client";
import { PaymentHistoryList, type PaymentHistoryLook } from "./PaymentHistoryList";
import { usePaymentHistory, type PaymentHistoryAccount } from "./usePaymentHistory";

/** 결제 내역. 설정(PC)과 프로필(모바일)이 함께 쓴다. 데모·비로그인·결제 미설정 환경에서는 그리지 않는다. */
export function PaymentHistory({ heading, layout, ...account }: PaymentHistoryAccount & PaymentHistoryLook) {
  const history = usePaymentHistory(account);
  return history && <PaymentHistoryList {...history} heading={heading} layout={layout} />;
}
