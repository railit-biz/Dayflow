// 하루 한 번 Vercel Cron 이 부른다(vercel.json). 청구할 구독을 청구하고 해지 기간이 끝난 구독을 만료한다.
// Vercel 은 CRON_SECRET 이 설정돼 있으면 Authorization: Bearer <CRON_SECRET> 을 붙여 보낸다.
import { timingSafeEqual } from "node:crypto";
import { usesPortone } from "@/lib/billing/portone";
import { billingServiceFromEnv } from "@/lib/billing/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(header: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(req: Request) {
  // 결제를 아직 켜지 않은 배포에서는 할 일이 없다.
  if (!process.env.TOSS_SECRET_KEY && !usesPortone()) return Response.json({ skipped: "not_configured" });
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "cron_not_configured" }, { status: 503 });
  if (!authorized(req.headers.get("authorization"), secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const service = billingServiceFromEnv();
  if (!service) return Response.json({ error: "not_configured" }, { status: 503 });
  try {
    return Response.json(await service.runDue());
  } catch (error) {
    console.error("[billing] 청구 작업 실패", error);
    return Response.json({ error: "billing_failed" }, { status: 500 });
  }
}
