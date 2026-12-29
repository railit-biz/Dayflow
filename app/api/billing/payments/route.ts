// 로그인한 사용자의 결제 내역. 결제 키와 결제사 실패 메시지는 보내지 않는다.
import { createPaymentHistoryHandler } from "@/lib/billing/history-store";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = createPaymentHistoryHandler({
  // 결제를 열지 않은 환경의 기준을 /api/billing 과 맞춘다.
  getAdmin: () => (supabaseConfigured() && billingServiceFromEnv() ? getAdminClient() : null),
  loadAccount: loadBillingAccount,
});
