"use client";
// 결제 API 호출과 토스 카드 등록창. 등록이 끝나면 토스가 successUrl 로 이동시킨다.
import type { CheckoutBilling } from "@/lib/payments/types";
import type { BillingSummary } from "./cycle";
import type { PaymentPage } from "./history";

/** 카드 등록창을 여는 데 필요한 값. */
export interface CardWindow {
  customerKey: string;
  customerEmail: string | null;
  successUrl: string;
  failUrl: string;
}

export interface CardRegistration extends CardWindow {
  trial: boolean;
  firstChargeAt: string | null;
}

export type BillingResponse<T> = { ok: true; data: T } | { ok: false; status: number; reason: string };

async function call<T>(path: string, init?: RequestInit): Promise<BillingResponse<T>> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    return { ok: false, status: 0, reason: "network" };
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok && body && typeof body === "object") return { ok: true, data: body as T };
  const reason = body && typeof body === "object" && "error" in body ? body.error : null;
  return { ok: false, status: res.status, reason: typeof reason === "string" ? reason : "error" };
}

export const getBilling = () => call<BillingSummary>("/api/billing", { cache: "no-store" });

export const getPayments = (cursor: string | null) =>
  call<PaymentPage>(`/api/billing/payments${cursor ? `?${new URLSearchParams({ cursor })}` : ""}`, { cache: "no-store" });

export const cancelBilling = () => call<BillingSummary>("/api/billing/cancel", { method: "POST" });

export const prepareCard = (billing: CheckoutBilling) =>
  call<CardRegistration>("/api/billing/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ billing }),
  });

/** 구독은 그대로 두고 카드만 바꾼다. 등록이 끝나면 /api/billing/card/confirm 으로 이동한다. */
export const prepareCardChange = () => call<CardWindow>("/api/billing/card/prepare", { method: "POST" });

/** 카드 등록창을 연다. PC 는 화면 위에 뜨고 모바일은 토스 화면으로 이동한다. 사용자가 닫으면 USER_CANCEL 로 실패한다. */
export async function openCardWindow(card: CardWindow): Promise<void> {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
  if (!clientKey) throw Object.assign(new Error("토스 클라이언트 키가 없습니다."), { code: "NOT_CONFIGURED" });
  const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
  const toss = await loadTossPayments(clientKey);
  await toss.payment({ customerKey: card.customerKey }).requestBillingAuth({
    method: "CARD",
    successUrl: card.successUrl,
    failUrl: card.failUrl,
    customerEmail: card.customerEmail,
  });
}
