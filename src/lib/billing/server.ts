import "server-only";
// 결제 라우트 공용: 환경 변수로 서비스 조립, 로그인 계정 조회, 요청 검사.
import { requirePlanRow } from "@/data/plan/types";
import { setUserPlan } from "@/lib/payments/plan-sync";
import type { CheckoutBilling } from "@/lib/payments/types";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { newCustomerKey, newOrderId } from "./cycle";
import { createBillingService, type BillingAccount, type BillingDeps, type BillingService } from "./service";
import { createSupabaseBillingStore } from "./store";
import { createPortoneClient, portoneConfigFromEnv, usesPortone } from "./portone";
import { tossClientFromEnv, type TossCallOptions, type TossClient } from "./toss";

/** 포트원 키가 있으면 포트원, 없으면 토스. 키가 일부만 있으면 토스로 넘어가지 않고 결제를 닫는다. */
function paymentClientFromEnv(options: TossCallOptions): TossClient | null {
  if (!usesPortone()) return tossClientFromEnv(options);
  const config = portoneConfigFromEnv();
  return config && createPortoneClient({ ...config, ...options });
}

/** 결제사 키·서비스 역할 키·Supabase 주소가 모두 있어야 결제를 연다. 환불 반영(reconcile.ts)도 같은 값을 쓴다. */
export function billingDepsFromEnv(options: TossCallOptions = {}): BillingDeps | null {
  const toss = paymentClientFromEnv(options);
  const admin = getAdminClient();
  if (!toss || !admin) return null;
  return {
    store: createSupabaseBillingStore(admin),
    toss,
    setPlan: async (userId, tier, at) => {
      const result = await setUserPlan(userId, tier, at);
      // 더 늦은 변경이 이미 있거나 탈퇴한 사용자면 다시 해도 바꿀 것이 없다.
      return result.ok || result.reason === "stale" || result.reason === "no_user";
    },
    now: () => new Date(),
    newOrderId,
    newCustomerKey,
  };
}

export function billingServiceFromEnv(): BillingService | null {
  const deps = billingDepsFromEnv();
  return deps && createBillingService(deps);
}

export function supabaseConfigured(): boolean {
  return !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

/** 로그인하지 않았으면 null. 플랜을 확인하지 못하면 예외. */
export async function loadBillingAccount(): Promise<BillingAccount | null> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user) return null;
  if (authError) throw authError;
  const { data, error } = await supabase.from("profiles").select("plan").eq("id", user.id).maybeSingle();
  if (error) throw error;
  return { userId: user.id, email: user.email, tier: requirePlanRow(data).tier };
}

/** 다른 사이트에서 보낸 요청을 막는다. */
export function rejectCrossOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin !== null && origin !== new URL(req.url).origin) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }
  return null;
}

/** JSON 본문의 billing(month|year)을 읽는다. 잘못된 요청이면 응답을 돌려준다. */
export async function readBilling(req: Request): Promise<CheckoutBilling | Response> {
  const contentType = req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return Response.json({ error: "invalid_content_type" }, { status: 415 });
  }
  const body: unknown = await req.json().catch(() => null);
  const billing = body && typeof body === "object" && "billing" in body ? body.billing : null;
  if (billing !== "month" && billing !== "year") {
    return Response.json({ error: "invalid_billing" }, { status: 400 });
  }
  return billing;
}

export function isBilling(value: unknown): value is CheckoutBilling {
  return value === "month" || value === "year";
}
