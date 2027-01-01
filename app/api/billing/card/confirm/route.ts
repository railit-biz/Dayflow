// 결제 수단 변경에서 돌아오는 주소. 새 빌링키를 저장하고 기존 빌링키를 지운다. 청구하지 않는다.
import { createCardConfirmHandler } from "@/lib/billing/card-change";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";

export const runtime = "nodejs";
// 빌링키 발급(최대 15초)과 기존 키 삭제(최대 4초)를 차례로 기다린다.
export const maxDuration = 30;

export const GET = createCardConfirmHandler({
  getService: () => (supabaseConfigured() ? billingServiceFromEnv() : null),
  loadAccount: loadBillingAccount,
});
