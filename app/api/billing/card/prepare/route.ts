// 결제 카드를 바꾸려고 카드 등록창을 열기 전에 부른다. 토스 customerKey 와 돌아올 주소를 돌려준다.
import { createCardPrepareHandler } from "@/lib/billing/card-change";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";

export const runtime = "nodejs";

export const POST = createCardPrepareHandler({
  getService: () => (supabaseConfigured() && process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ? billingServiceFromEnv() : null),
  loadAccount: loadBillingAccount,
});
