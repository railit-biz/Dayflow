import "server-only";
// 결제 내역 조회. RLS 를 우회하는 service_role 로 읽으므로 반드시 로그인한 사용자의 id 로만 조회한다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { decodeCursor, encodeCursor, toPaymentItem, type PaymentCursor, type PaymentPage } from "./history";

export const PAYMENT_PAGE_SIZE = 20;
const COLUMNS = "order_id, billing, amount, status, approved_at, created_at, refunded_amount, refunded_at, receipt_url";

export async function listPayments(
  admin: SupabaseClient<Database>,
  userId: string,
  cursor: PaymentCursor | null,
): Promise<PaymentPage> {
  let query = admin.from("billing_payments").select(COLUMNS).eq("user_id", userId);
  // 같은 시각의 결제는 주문번호로 순서를 정해 쪽 경계에서 빠지거나 겹치지 않게 한다.
  if (cursor) {
    const { createdAt, orderId } = cursor;
    query = query.or(`created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",order_id.lt."${orderId}")`);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("order_id", { ascending: false })
    .limit(PAYMENT_PAGE_SIZE + 1);
  if (error) throw error;

  const rows = data.slice(0, PAYMENT_PAGE_SIZE);
  const last = rows.at(-1);
  return {
    payments: rows.map(toPaymentItem),
    nextCursor: last && data.length > PAYMENT_PAGE_SIZE
      ? encodeCursor({ createdAt: last.created_at, orderId: last.order_id })
      : null,
  };
}

/** GET /api/billing/payments. 조회할 사용자는 세션에서만 정하고 요청에서는 커서만 읽는다. */
export function createPaymentHistoryHandler({ getAdmin, loadAccount }: {
  /** 결제가 설정되지 않은 환경이면 null. */
  getAdmin: () => SupabaseClient<Database> | null;
  loadAccount: () => Promise<{ userId: string } | null>;
}) {
  const reply = (body: PaymentPage | { error: string }, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

  return async function payments(req: Request): Promise<Response> {
    const admin = getAdmin();
    if (!admin) return reply({ error: "not_configured" }, 501);

    let account: { userId: string } | null;
    try {
      account = await loadAccount();
    } catch {
      return reply({ error: "plan_unavailable" }, 503);
    }
    if (!account) return reply({ error: "unauthorized" }, 401);

    const raw = new URL(req.url).searchParams.get("cursor");
    const cursor = raw === null ? null : decodeCursor(raw);
    if (raw !== null && !cursor) return reply({ error: "invalid_cursor" }, 400);

    try {
      return reply(await listPayments(admin, account.userId, cursor));
    } catch {
      console.error("[billing] 결제 내역 조회 실패");
      return reply({ error: "billing_unavailable" }, 503);
    }
  };
}
