// 포트원 웹훅. 검증과 응답 규칙은 src/lib/billing/portone-webhook.ts, 취소 반영은 reconcile.ts 에 있다.
import { portoneConfigFromEnv } from "@/lib/billing/portone";
import { createPortoneWebhookHandler, reconcilePortoneOrder } from "@/lib/billing/portone-webhook";
import { billingDepsFromEnv } from "@/lib/billing/server";

export const runtime = "nodejs";
export const maxDuration = 15;

/** 조회와 빌링키 삭제를 차례로 부르므로 한 번의 제한을 전체 제한의 절반보다 짧게 둔다. */
const CALL_TIMEOUT_MS = 3_500;

export const POST = createPortoneWebhookHandler({
  // 키가 일부만 있으면 결제를 닫은 상태라 웹훅도 503 으로 답한다.
  secret: () => portoneConfigFromEnv()?.webhookSecret,
  reconcile: async (orderId) => {
    const deps = billingDepsFromEnv({ timeoutMs: CALL_TIMEOUT_MS });
    return deps ? reconcilePortoneOrder(deps, orderId) : { kind: "unavailable" };
  },
});
