// 결제 수단을 바꾸려고 결제창을 열기 전에 부른다. 결제창에 넘길 값을 돌려준다.
import { createCardPrepareHandler } from "@/lib/billing/card-change";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";
import { canRegisterCard } from "@/lib/billing/setup";

export const runtime = "nodejs";

export const POST = createCardPrepareHandler({
  getService: () => (supabaseConfigured() && canRegisterCard() ? billingServiceFromEnv() : null),
  loadAccount: loadBillingAccount,
});
