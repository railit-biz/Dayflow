// 카드 등록창을 열기 전에 부른다. 토스 customerKey 와 돌아올 주소, 체험·첫 청구 안내를 돌려준다.
import { billingServiceFromEnv, loadBillingAccount, readBilling, rejectCrossOrigin, supabaseConfigured } from "@/lib/billing/server";
import type { BillingAccount } from "@/lib/billing/service";
import { canRegisterCard } from "@/lib/billing/setup";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const crossOrigin = rejectCrossOrigin(req);
  if (crossOrigin) return crossOrigin;
  const billing = await readBilling(req);
  if (billing instanceof Response) return billing;

  const service = billingServiceFromEnv();
  if (!supabaseConfigured() || !service || !canRegisterCard()) {
    return Response.json({ error: "not_configured" }, { status: 501 });
  }

  let account: BillingAccount | null;
  try {
    account = await loadBillingAccount();
  } catch {
    return Response.json({ error: "plan_unavailable" }, { status: 503 });
  }
  if (!account) return Response.json({ error: "unauthorized" }, { status: 401 });

  const result = await service.prepare(account, billing).catch(() => null);
  if (!result) return Response.json({ error: "billing_unavailable" }, { status: 503 });
  if (!result.ok) return Response.json({ error: result.reason }, { status: 409 });

  // 세션 쿠키가 있는 같은 주소로 돌아와야 하므로 요청 주소를 기준으로 만든다.
  const origin = new URL(req.url).origin;
  return Response.json({
    customerKey: result.customerKey,
    customerEmail: account.email ?? null,
    successUrl: `${origin}/api/billing/confirm?billing=${billing}&ticket=${result.ticket}`,
    // 토스가 code·message 를 덧붙인다.
    failUrl: `${origin}/dashboard?billing=failed`,
    trial: result.trial,
    amount: result.amount,
    firstChargeAt: result.firstChargeAt,
  });
}
