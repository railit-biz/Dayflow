// Pro 해지. 빌링키를 지우고 남은 기간까지 Pro 를 유지한다. 결제 결과를 확인하는 중이면 해지를 예약한다.
import { usesPortone } from "@/lib/billing/portone";
import { billingServiceFromEnv, loadBillingAccount, rejectCrossOrigin, supabaseConfigured } from "@/lib/billing/server";
import type { BillingAccount } from "@/lib/billing/service";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const crossOrigin = rejectCrossOrigin(req);
  if (crossOrigin) return crossOrigin;

  const service = billingServiceFromEnv();
  if (!supabaseConfigured() || !service) return Response.json({ error: "not_configured" }, { status: 501 });

  let account: BillingAccount | null;
  try {
    account = await loadBillingAccount();
  } catch {
    return Response.json({ error: "plan_unavailable" }, { status: 503 });
  }
  if (!account) return Response.json({ error: "unauthorized" }, { status: 401 });

  const result = await service.cancel(account.userId).catch(() => null);
  if (!result) return Response.json({ error: "billing_unavailable" }, { status: 503 });
  if (!result.ok) return Response.json({ error: result.reason }, { status: 409 });
  return Response.json({ ...result.summary, kakaopay: usesPortone() });
}
