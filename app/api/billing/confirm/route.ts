// 카드 등록창에서 돌아오는 주소. 토스는 authKey, 포트원은 billingKey(실패하면 code)를 붙인다. 결과에 맞는 화면으로 돌려보낸다.
// 같은 주소를 다시 열면 응답을 잃은 가입만 이어서 마친다. 이미 등록했거나 해지했으면 ticket 이 맞지 않아 아무것도 하지 않는다.
import { NextResponse } from "next/server";
import { isKakaopayReturn, readCardReturn } from "@/lib/billing/card-return";
import { billingServiceFromEnv, isBilling, loadBillingAccount, supabaseConfigured } from "@/lib/billing/server";
import type { BillingAccount, ConfirmResult } from "@/lib/billing/service";

export const runtime = "nodejs";
// 체험을 이미 쓴 재가입은 이 요청 안에서 바로 청구한다(토스 승인은 최대 60초).
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin), 303);
  const via = isKakaopayReturn(url.searchParams) ? "&via=kakaopay" : "";
  const failed = (code: string) => to(`/dashboard?billing=failed&code=${encodeURIComponent(code)}${via}`);

  const billing = url.searchParams.get("billing");
  const card = readCardReturn(url.searchParams);
  const ticket = url.searchParams.get("ticket");
  if (!card.ok) return failed(card.code);
  if (!isBilling(billing)) return failed("INVALID_REQUEST");
  const { authKey, customerKey } = card;

  const service = billingServiceFromEnv();
  if (!supabaseConfigured() || !service) return failed("NOT_CONFIGURED");

  let account: BillingAccount | null;
  try {
    account = await loadBillingAccount();
  } catch {
    return failed("PLAN_UNAVAILABLE");
  }
  if (!account) return to("/login?next=/dashboard");

  const result: ConfirmResult = await service
    .confirm(account, { authKey, customerKey, billing, ticket })
    .catch((): ConfirmResult => ({ ok: false, reason: "store_error" }));
  if (result.ok || result.reason === "already_subscribed") return to(`/dashboard?upgraded=1${via}`);
  if (result.reason === "pending") return to("/dashboard?billing=pending");
  return failed("code" in result ? result.code : result.reason.toUpperCase());
}
