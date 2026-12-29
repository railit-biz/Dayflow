import "server-only";
// 결제 카드 변경 라우트. 가입용 prepare·confirm 과 주소를 나눠 카드 변경이 체험·청구를 시작하는 일이 없게 한다.
import { NextResponse } from "next/server";
import { rejectCrossOrigin } from "./server";
import type { BillingAccount, BillingService, CardChangeResult } from "./service";

/** PC 는 계정·결제 섹션, 모바일은 프로필이 열린다. 둘 다 결제 카드가 보이는 화면이다. */
const RETURN_PATH = "/dashboard/settings?tab=account";

interface CardChangeDeps {
  /** 결제가 설정되지 않은 환경이면 null. */
  getService: () => Pick<BillingService, "prepareCardChange" | "changeCard"> | null;
  /** 로그인하지 않았으면 null. 확인하지 못하면 예외. */
  loadAccount: () => Promise<Pick<BillingAccount, "userId" | "email"> | null>;
}

/** POST /api/billing/card/prepare. 카드 등록창을 열기 전에 부른다. */
export function createCardPrepareHandler({ getService, loadAccount }: CardChangeDeps) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });

  return async function prepare(req: Request): Promise<Response> {
    const crossOrigin = rejectCrossOrigin(req);
    if (crossOrigin) return crossOrigin;
    const service = getService();
    if (!service) return fail("not_configured", 501);

    let account: Awaited<ReturnType<typeof loadAccount>>;
    try {
      account = await loadAccount();
    } catch {
      return fail("plan_unavailable", 503);
    }
    if (!account) return fail("unauthorized", 401);

    const result = await service.prepareCardChange(account.userId).catch(() => null);
    if (!result) return fail("billing_unavailable", 503);
    if (!result.ok) return fail(result.reason, 409);

    // 세션 쿠키가 있는 같은 주소로 돌아와야 하므로 요청 주소를 기준으로 만든다.
    const { origin } = new URL(req.url);
    return Response.json({
      customerKey: result.customerKey,
      customerEmail: account.email ?? null,
      successUrl: `${origin}/api/billing/card/confirm?ticket=${result.ticket}`,
      // 토스가 code·message 를 덧붙인다.
      failUrl: `${origin}${RETURN_PATH}&card=failed`,
    }, { headers: { "Cache-Control": "no-store" } });
  };
}

/** GET /api/billing/card/confirm. 토스 카드 등록창의 successUrl. */
export function createCardConfirmHandler({ getService, loadAccount }: CardChangeDeps) {
  return async function confirm(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const to = (path: string) => NextResponse.redirect(new URL(path, url.origin), 303);
    const failed = (code: string) => to(`${RETURN_PATH}&card=failed&code=${encodeURIComponent(code)}`);

    const ticket = url.searchParams.get("ticket") ?? "";
    const authKey = url.searchParams.get("authKey") ?? "";
    const customerKey = url.searchParams.get("customerKey") ?? "";
    if (!ticket || !authKey || authKey.length > 300 || !customerKey || customerKey.length > 255) return failed("INVALID_REQUEST");

    const service = getService();
    if (!service) return failed("NOT_CONFIGURED");

    let account: Awaited<ReturnType<typeof loadAccount>>;
    try {
      account = await loadAccount();
    } catch {
      return failed("PLAN_UNAVAILABLE");
    }
    if (!account) return to(`/login?next=${encodeURIComponent(RETURN_PATH)}`);

    const result = await service
      .changeCard(account.userId, { authKey, customerKey, ticket })
      .catch((): CardChangeResult => ({ ok: false, reason: "store_error" }));
    if (result.ok || result.reason === "already_changed") return to(`${RETURN_PATH}&card=changed`);
    return failed("code" in result ? result.code : result.reason.toUpperCase());
  };
}
