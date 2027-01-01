"use client";
// 결제 API 호출과 카드 등록창. 등록이 끝나면 confirm 주소로 이동한다.
import type { CheckoutBilling } from "@/lib/payments/types";
import { portoneFailureCode } from "./card-return";
import type { PaymentPage } from "./history";
import type { CheckoutSummary } from "./messages";
import type { PortoneWindow } from "./portone";

/** 카드 등록창을 여는 데 필요한 값. */
export interface CardWindow {
  customerKey: string;
  customerEmail: string | null;
  successUrl: string;
  failUrl: string;
  /** 서버가 포트원(카카오페이)을 쓸 때만 있다. */
  portone?: PortoneWindow;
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

export const getBilling = () => call<CheckoutSummary>("/api/billing", { cache: "no-store" });

export const getPayments = (cursor: string | null) =>
  call<PaymentPage>(`/api/billing/payments${cursor ? `?${new URLSearchParams({ cursor })}` : ""}`, { cache: "no-store" });

export const cancelBilling = () => call<CheckoutSummary>("/api/billing/cancel", { method: "POST" });

export const prepareCard = (billing: CheckoutBilling) =>
  call<CardRegistration>("/api/billing/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ billing }),
  });

/** 구독은 그대로 두고 카드만 바꾼다. 등록이 끝나면 /api/billing/card/confirm 으로 이동한다. */
export const prepareCardChange = () => call<CardWindow>("/api/billing/card/prepare", { method: "POST" });

interface PortoneSdk {
  requestIssueBillingKey(
    request: PortoneWindow,
  ): Promise<{ billingKey?: string; code?: string; message?: string; pgMessage?: string } | undefined>;
}

const PORTONE_SDK = "https://cdn.portone.io/v2/browser-sdk.js";

function loadPortone(): Promise<PortoneSdk> {
  const sdk = () => (window as unknown as { PortOne?: PortoneSdk }).PortOne;
  const loaded = sdk();
  if (loaded) return Promise.resolve(loaded);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      // 다시 누르면 새로 받도록 지운다.
      script.remove();
      reject(Object.assign(new Error("카카오페이 결제창을 불러오지 못했습니다."), { code: "SDK_LOAD_FAILED" }));
    };
    script.src = PORTONE_SDK;
    script.onload = () => {
      const ready = sdk();
      if (ready) resolve(ready);
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });
}

/** PC 는 결과를 여기서 받고, 모바일은 포트원이 redirectUrl 로 옮긴다. 둘 다 같은 confirm 주소로 간다. */
async function openPortone(request: PortoneWindow): Promise<void> {
  const sdk = await loadPortone();
  // 창을 열지 못하면 code·message 가 있는 예외가 온다.
  const result = await sdk.requestIssueBillingKey(request).catch((error: { code?: string; message?: string; pgMessage?: string } | null) => ({
    billingKey: undefined, code: error?.code ?? "UNKNOWN", message: error?.message, pgMessage: error?.pgMessage,
  }));
  // 실패해도 billingKey 가 함께 올 수 있어 code 를 먼저 본다.
  if (!result?.billingKey || result.code) {
    throw Object.assign(new Error("카카오페이를 등록하지 못했습니다."), { code: portoneFailureCode(result ?? {}) });
  }
  const url = new URL(request.redirectUrl);
  url.searchParams.set("billingKey", result.billingKey);
  // 서버가 곧바로 결과 화면으로 돌려보내므로 빌링키가 든 주소는 방문 기록에 남지 않는다.
  window.location.assign(url.href);
}

/** 카드 등록창을 연다. PC 는 화면 위에 뜨고 모바일은 결제사 화면으로 이동한다. 사용자가 닫으면 USER_CANCEL 로 실패한다. */
export async function openCardWindow(card: CardWindow): Promise<void> {
  if (card.portone) return openPortone(card.portone);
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
