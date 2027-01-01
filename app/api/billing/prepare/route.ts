// 결제창을 열기 전에 부른다. 결제창에 넘길 값과 체험·첫 청구 안내를 돌려준다.
import { cardReturnUrl } from "@/lib/billing/card-return";
import { portoneWindow } from "@/lib/billing/portone";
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
  const { customerKey } = result;
  const returnUrl = cardReturnUrl(`${origin}/api/billing/confirm?billing=${billing}&ticket=${result.ticket}`, customerKey);
  return Response.json({
    portone: portoneWindow({ customerKey, customerEmail: account.email ?? null, returnUrl }),
    trial: result.trial,
    amount: result.amount,
    firstChargeAt: result.firstChargeAt,
  });
}
