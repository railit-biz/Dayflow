import "server-only";
// 토스페이먼츠 웹훅 처리. 문서: https://docs.tosspayments.com/reference/using-api/webhook-events
//
// - 본문은 "이 주문을 다시 확인하라"는 신호로만 쓴다. 금액·상태는 reconcile 이 토스에서 직접 조회한다.
// - 200 이 아니면 토스가 최대 7회 다시 보낸다. 다시 받아서 나아질 실패만 5xx 로 답한다.
// - 중복 수신을 따로 기록하지 않는다. PAYMENT_STATUS_CHANGED 에는 eventId 가 없고 transmission-id 는
//   보낼 때마다 바뀐다. reconcile 이 멱등이라 여러 번 불러도 되고, 기록이 없으니 실패한 웹훅의
//   재전송이 "이미 처리됨"으로 버려질 일도 없다.
import { parseEventTime } from "@/lib/webhooks/event-time";
import { verifyTossSignature } from "@/lib/webhooks/verify";
import { shouldRetry, type ReconcileResult } from "./reconcile";

export const SIGNATURE_HEADER = "tosspayments-webhook-signature";
export const TRANSMISSION_TIME_HEADER = "tosspayments-webhook-transmission-time";

/** 토스 권장값. 발송 시각이 수신 시각과 이보다 많이 차이 나면 재생 공격으로 보고 거부한다. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;
/** Payment 객체는 수 KB 다. 서명을 확인하기 전에 읽는 양을 제한한다. */
export const MAX_BODY_BYTES = 256 * 1024;
/** 토스는 10초 안에 응답을 받아야 한다. 본문 수신과 네트워크 시간을 남긴다. */
const RECONCILE_TIMEOUT_MS = 8_000;

/** 주문 하나를 토스와 다시 맞춘 결과. */
export type ReconcileOutcome =
  /** 우리 DB 에 없는 주문. */
  | { kind: "unknown_order" }
  /** 이미 반영했거나 바꿀 것이 없다. */
  | { kind: "unchanged" }
  /** 취소를 반영했다. */
  | { kind: "applied" }
  /** 우리 결제가 아직 pending 이라 판단할 수 없다. */
  | { kind: "pending" }
  /** 토스 조회나 DB 처리에 실패했다. 다시 하면 될 수 있다. */
  | { kind: "unavailable" }
  /** 토스의 결제가 우리 기록과 다르다. 다시 해도 같으므로 사람이 확인해야 한다. */
  | { kind: "mismatch"; reason: string };

/**
 * 우리 DB 의 결제인지 확인하고, 토스에서 다시 조회해 취소를 반영한다.
 * 같은 주문으로 여러 번, 동시에 불러도 결과가 같아야 한다. timeoutMs 를 넘기면 응답은 먼저 503 으로 나간다.
 */
export type ReconcileTossOrder = (orderId: string, options: { timeoutMs: number }) => Promise<ReconcileOutcome>;

/** reconcile.ts 의 결과를 웹훅 응답으로 줄인다. 환불만 기록되고 구독·플랜 반영이 남았으면 다시 받는다. */
export function toWebhookOutcome(result: ReconcileResult): ReconcileOutcome {
  if (result.kind === "payment_pending") return { kind: "pending" };
  if (shouldRetry(result)) return { kind: "unavailable" };
  return result as Extract<ReconcileResult, { kind: "unknown_order" | "unchanged" | "applied" | "mismatch" }>;
}

export interface TossWebhookDeps {
  /** 요청마다 읽는다. 비어 있으면 503. */
  secret(): string | undefined;
  reconcile: ReconcileTossOrder;
  now?(): Date;
  timeoutMs?: number;
}

/**
 * transmission-time 해석. 문서에 이 헤더의 형식은 따로 없어 웹훅 본문 createdAt 의 형식
 * (yyyy-MM-dd'T'HH:mm:ss.SSSSSS, 끝자리 0 생략 가능, ±hh:mm 이 붙기도 함)을 따른다고 본다.
 * 오프셋이 없으면 KST 로 읽는다. BILLING_DELETED 의 createdAt 설명에 적힌 규칙이다.
 */
export function parseTransmissionTime(value: string): Date | null {
  const time = value.trim();
  return parseEventTime(/(?:Z|[+-]\d{2}:\d{2})$/.test(time) ? time : `${time}+09:00`);
}

/** 본문을 바이트 그대로 읽는다. 상한을 넘으면 null. */
export async function readBody(req: Request): Promise<Uint8Array | null> {
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function parseJson(body: Uint8Array): Record<string, unknown> | null {
  try {
    return asObject(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)));
  } catch {
    return null;
  }
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** 주문을 다시 맞춘다. 시간을 넘기거나 실패하면 unavailable 로 답해 웹훅을 다시 받는다. */
export async function reconcileWithin(
  run: ReconcileTossOrder,
  orderId: string,
  provider: "toss" | "portone",
  timeoutMs = RECONCILE_TIMEOUT_MS,
): Promise<ReconcileOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<ReconcileOutcome>((resolve) => {
    timer = setTimeout(() => {
      console.warn(`[webhook:${provider}] 처리 시간 초과 (order=${JSON.stringify(orderId)})`);
      resolve({ kind: "unavailable" });
    }, timeoutMs);
  });
  try {
    return await Promise.race([run(orderId, { timeoutMs }), timeout]);
  } catch (error) {
    // 오류 문구에 결제 정보가 섞일 수 있어 종류만 남긴다.
    const { code, name } = asObject(error) ?? {};
    console.error(`[webhook:${provider}] 처리 실패 (order=${JSON.stringify(orderId)}, ${String(code ?? name ?? "unknown")})`);
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

export function createTossWebhookHandler(deps: TossWebhookDeps) {
  const now = deps.now ?? (() => new Date());

  async function paymentStatusChanged(event: Record<string, unknown>): Promise<Response> {
    const orderId = asObject(event.data)?.orderId;
    if (typeof orderId !== "string" || !orderId) return fail("invalid_event", 400);

    const outcome = await reconcileWithin(deps.reconcile, orderId, "toss", deps.timeoutMs);
    switch (outcome.kind) {
      case "unknown_order":
      case "unchanged":
      case "applied":
        return Response.json({ received: true, result: outcome.kind });
      case "mismatch":
        console.error(`[webhook:toss] 결제 불일치, 확인 필요 (order=${JSON.stringify(orderId)}, ${outcome.reason})`);
        return Response.json({ received: true, result: outcome.kind });
      case "pending":
      case "unavailable":
        return fail(outcome.kind, 503);
    }
  }

  return async function handle(req: Request): Promise<Response> {
    const secret = deps.secret();
    if (!secret) return fail("not_configured", 503);

    let body: Uint8Array | null;
    try {
      body = await readBody(req);
    } catch {
      return fail("unreadable_body", 400);
    }
    if (!body) return fail("payload_too_large", 413);

    const transmissionTime = req.headers.get(TRANSMISSION_TIME_HEADER) ?? "";
    if (!verifyTossSignature(body, transmissionTime, secret, req.headers.get(SIGNATURE_HEADER) ?? "")) {
      return fail("invalid_signature", 401);
    }
    const sentAt = parseTransmissionTime(transmissionTime);
    if (!sentAt || Math.abs(now().getTime() - sentAt.getTime()) > MAX_CLOCK_SKEW_MS) {
      // 서명은 맞는데 시각이 틀리면 재생 공격이거나 시각 형식이 예상과 다른 것이다. 구분할 수 있게 값을 남긴다.
      console.warn(`[webhook:toss] 발송 시각 거부 (${sentAt ? "5분 초과" : "형식 오류"}, ${JSON.stringify(transmissionTime)})`);
      return fail("invalid_transmission_time", 401);
    }

    const event = parseJson(body);
    if (!event) return fail("invalid_json", 400);

    switch (event.eventType) {
      case "PAYMENT_STATUS_CHANGED":
        return paymentStatusChanged(event);
      case "BILLING_DELETED":
        // 빌링키를 조회할 API 가 없어 사실인지 확인할 수 없다. 구독은 그대로 두고, 정말 지워졌다면
        // 다음 청구의 거절로 처리한다. 빌링키는 로그에 남기지 않는다.
        console.warn("[webhook:toss] BILLING_DELETED 수신. 구독은 바꾸지 않음. 대상은 토스 개발자센터 웹훅 전송 기록에서 확인");
        return Response.json({ received: true, ignored: true });
      default:
        // DEPOSIT_CALLBACK 처럼 eventType 이 없는 이벤트도 여기로 온다.
        return Response.json({ received: true, ignored: true });
    }
  };
}
