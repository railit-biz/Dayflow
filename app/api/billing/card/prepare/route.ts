// 결제 카드를 바꾸려고 카드 등록창을 열기 전에 부른다. 토스 customerKey 와 돌아올 주소를 돌려준다.
import { createCardPrepareHandler } from "@/lib/billing/card-change";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";
import { canRegisterCard } from "@/lib/billing/setup";

export const runtime = "nodejs";

export const POST = createCardPrepareHandler({
  getService: () => (supabaseConfigured() && canRegisterCard() ? billingServiceFromEnv() : null),
  loadAccount: loadBillingAccount,
});
