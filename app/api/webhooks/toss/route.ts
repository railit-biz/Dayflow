// 토스페이먼츠 웹훅. 검증과 응답 규칙은 src/lib/billing/toss-webhook.ts, 취소 반영은 reconcile.ts 에 있다.
import { reconcileOrder } from "@/lib/billing/reconcile";
import { billingDepsFromEnv } from "@/lib/billing/server";
import { createTossWebhookHandler, toWebhookOutcome } from "@/lib/billing/toss-webhook";

export const runtime = "nodejs";
export const maxDuration = 15;

/** 조회와 빌링키 삭제를 차례로 부르므로 한 번의 제한을 전체 제한의 절반보다 짧게 둔다. */
const TOSS_CALL_TIMEOUT_MS = 3_500;

export const POST = createTossWebhookHandler({
  secret: () => process.env.TOSS_WEBHOOK_SECRET,
  reconcile: async (orderId) => {
    const deps = billingDepsFromEnv({ timeoutMs: TOSS_CALL_TIMEOUT_MS });
    return deps ? toWebhookOutcome(await reconcileOrder(deps, orderId)) : { kind: "unavailable" };
  },
});
