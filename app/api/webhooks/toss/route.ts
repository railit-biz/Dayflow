// 토스페이먼츠 웹훅. 검증과 응답 규칙은 src/lib/billing/toss-webhook.ts 에 있다.
import { createTossWebhookHandler, type ReconcileTossOrder } from "@/lib/billing/toss-webhook";

export const runtime = "nodejs";
export const maxDuration = 15;

// 임시 연결: 취소 반영 기능이 병합되기 전까지 결제 웹훅에 503 으로 답해 토스가 다시 보내게 한다.
// 병합하면 이 함수를 실제 reconcile 로 바꾼다.
const reconcile: ReconcileTossOrder = async () => ({ kind: "unavailable" });

export const POST = createTossWebhookHandler({
  secret: () => process.env.TOSS_WEBHOOK_SECRET,
  reconcile,
});
