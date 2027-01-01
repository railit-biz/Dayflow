import "server-only";
// 포트원 V2 웹훅(2024-04-25 버전). 문서: https://developers.portone.io/opi/ko/integration/webhook/readme-v2
// 서명 규격: https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
//
// - 본문은 "이 결제를 다시 확인하라"는 신호로만 쓴다. 금액·상태는 reconcile 이 포트원에서 직접 조회한다.
// - 200 이 아니면 포트원이 다시 보낸다. 다시 받아서 나아질 실패만 5xx 로 답한다.
// - webhook-id 로 중복을 거르지 않는다. reconcile 이 멱등이고, 기록해 두면 실패한 웹훅의 재전송이 버려질 수 있다.
import { createHmac, timingSafeEqual } from "node:crypto";
import { reconcileOrder } from "./reconcile";
import { createBillingService, type BillingDeps } from "./service";
import { parseJson, readBody, reconcileWithin, toWebhookOutcome, type ReconcileOutcome, type ReconcileTossOrder } from "./toss-webhook";

/** 발송 시각이 수신 시각과 이보다 많이 차이 나면 재생 공격으로 보고 거부한다. 다시 보낼 때는 시각도 새로 찍힌다. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;

/** 다시 확인할 종류. 승인은 보통 청구한 쪽이 기록하지만, 결과를 놓쳤으면 여기서 마무리한다. */
const PAYMENT_EVENTS = new Set(["Transaction.Paid", "Transaction.PartialCancelled", "Transaction.Cancelled"]);

/** "whsec_" 뒤의 base64 를 푼다. 빈 키로 계산한 서명은 누구나 만들 수 있으므로 모양이 틀리면 null. */
function decodeSecret(secret: string): Buffer | null {
  const encoded = secret.trim().replace(/^whsec_/, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null;
  const key = Buffer.from(encoded, "base64");
  return key.length > 0 ? key : null;
}

/** "{id}.{timestamp}.{본문}" 의 HMAC-SHA256 이 공백으로 나뉜 "v1,<base64>" 중 하나와 같으면 true. */
function verifySignature(body: Uint8Array, id: string, timestamp: string, key: Buffer, header: string): boolean {
  if (!id || !timestamp) return false;
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(body).digest();
  return header.split(" ").some((part) => {
    // Buffer.from 은 잘못된 문자를 건너뛰므로 SHA-256(32바이트)의 base64 모양인지 먼저 본다.
    const encoded = /^v1,([A-Za-z0-9+/]{43}=)$/.exec(part)?.[1];
    return !!encoded && timingSafeEqual(expected, Buffer.from(encoded, "base64"));
  });
}

/** 취소를 반영한다. 승인 결과를 아직 모르던 주문이면 먼저 마무리해 다음 청구 작업까지 기다리지 않게 한다. */
export async function reconcilePortoneOrder(deps: BillingDeps, orderId: string): Promise<ReconcileOutcome> {
  let result = await reconcileOrder(deps, orderId);
  if (result.kind === "payment_pending") {
    await createBillingService(deps).settlePending(orderId);
    result = await reconcileOrder(deps, orderId);
  }
  return toWebhookOutcome(result);
}

export interface PortoneWebhookDeps {
  /** 요청마다 읽는다. 비어 있으면 503. */
  secret(): string | undefined;
  reconcile: ReconcileTossOrder;
  now?(): Date;
  timeoutMs?: number;
}

const fail = (error: string, status: number) => Response.json({ error }, { status });
const ignored = () => Response.json({ received: true, ignored: true });

export function createPortoneWebhookHandler(deps: PortoneWebhookDeps) {
  const now = deps.now ?? (() => new Date());

  async function paymentChanged(data: unknown): Promise<Response> {
    // 결제 번호를 주문번호로 만들었으므로 paymentId 가 곧 주문번호다.
    const orderId = data && typeof data === "object" && "paymentId" in data ? data.paymentId : null;
    if (typeof orderId !== "string" || !orderId) return fail("invalid_event", 400);

    const outcome = await reconcileWithin(deps.reconcile, orderId, "portone", deps.timeoutMs);
    if (outcome.kind === "pending" || outcome.kind === "unavailable") return fail(outcome.kind, 503);
    if (outcome.kind === "mismatch") {
      console.error(`[webhook:portone] 결제 불일치, 확인 필요 (order=${JSON.stringify(orderId)}, ${outcome.reason})`);
    }
    return Response.json({ received: true, result: outcome.kind });
  }

  return async function handle(req: Request): Promise<Response> {
    const secret = deps.secret();
    if (!secret) return fail("not_configured", 503);
    const key = decodeSecret(secret);
    if (!key) {
      console.error("[webhook:portone] PORTONE_WEBHOOK_SECRET 형식이 잘못됐어요");
      return fail("not_configured", 503);
    }

    let body: Uint8Array | null;
    try {
      body = await readBody(req);
    } catch {
      return fail("unreadable_body", 400);
    }
    if (!body) return fail("payload_too_large", 413);

    const header = (name: string) => req.headers.get(name) ?? "";
    const timestamp = header("webhook-timestamp");
    if (!verifySignature(body, header("webhook-id"), timestamp, key, header("webhook-signature"))) {
      return fail("invalid_signature", 401);
    }
    if (!/^\d{1,12}$/.test(timestamp) || Math.abs(now().getTime() - Number(timestamp) * 1000) > MAX_CLOCK_SKEW_MS) {
      console.warn(`[webhook:portone] 발송 시각 거부 (${JSON.stringify(timestamp)})`);
      return fail("invalid_timestamp", 401);
    }

    const event = parseJson(body);
    if (!event) return fail("invalid_json", 400);
    if (typeof event.type !== "string") {
      // 콘솔에서 옛 버전(2024-01-01)을 고르면 type 이 없다. 200 으로 답하면 취소를 놓치는 것을 알 수 없다.
      console.error("[webhook:portone] type 이 없는 웹훅. 콘솔의 웹훅 버전이 2024-04-25 인지 확인해 주세요");
      return fail("invalid_event", 400);
    }

    if (PAYMENT_EVENTS.has(event.type)) return paymentChanged(event.data);
    if (event.type === "BillingKey.Deleted") {
      // 구독은 그대로 두고, 쓰던 키가 지워졌다면 다음 청구의 거절로 처리한다. 우리가 지웠을 때도 올 수 있다.
      // 빌링키는 로그에 남기지 않는다.
      console.warn("[webhook:portone] BillingKey.Deleted 수신. 구독은 바꾸지 않음. 대상은 포트원 콘솔에서 확인");
    }
    return ignored();
  };
}
