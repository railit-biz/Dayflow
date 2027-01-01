// 설정 화면용 구독 상태. 빌링키·고객 키는 보내지 않는다.
import { usesPortone } from "@/lib/billing/portone";
import { billingServiceFromEnv, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";
import type { BillingAccount } from "@/lib/billing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const service = billingServiceFromEnv();
  if (!supabaseConfigured() || !service) return Response.json({ error: "not_configured" }, { status: 501 });

  let account: BillingAccount | null;
  try {
    account = await loadBillingAccount();
  } catch {
    return Response.json({ error: "plan_unavailable" }, { status: 503 });
  }
  if (!account) return Response.json({ error: "unauthorized" }, { status: 401 });

  const summary = await service.status(account).catch(() => null);
  if (!summary) return Response.json({ error: "billing_unavailable" }, { status: 503 });
  return Response.json({ ...summary, kakaopay: usesPortone() }, { headers: { "Cache-Control": "no-store" } });
}
