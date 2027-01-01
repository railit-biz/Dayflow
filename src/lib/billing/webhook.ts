import "server-only";
// 결제 웹훅에서 결제사와 상관없이 쓰는 부분: 본문 읽기, 주문을 다시 맞추는 시간 제한, 결과를 응답으로 줄이기.
// 서명과 이벤트 종류는 portone-webhook.ts 에서 다룬다.
import { shouldRetry, type ReconcileResult } from "./reconcile";

/** 결제 웹훅은 수 KB 다. 서명을 확인하기 전에 읽는 양을 제한한다. */
export const MAX_BODY_BYTES = 256 * 1024;
/** 결제사가 기다리는 시간 안에 답한다. 본문 수신과 네트워크 시간을 남긴다. */
const RECONCILE_TIMEOUT_MS = 8_000;

/** 주문 하나를 결제사와 다시 맞춘 결과. */
export type ReconcileOutcome =
  /** 우리 DB 에 없는 주문. */
  | { kind: "unknown_order" }
  /** 이미 반영했거나 바꿀 것이 없다. */
  | { kind: "unchanged" }
  /** 취소를 반영했다. */
  | { kind: "applied" }
  /** 우리 결제가 아직 pending 이라 판단할 수 없다. */
  | { kind: "pending" }
  /** 결제사 조회나 DB 처리에 실패했다. 다시 하면 될 수 있다. */
  | { kind: "unavailable" }
  /** 결제사의 결제가 우리 기록과 다르다. 다시 해도 같으므로 사람이 확인해야 한다. */
  | { kind: "mismatch"; reason: string };

/**
 * 우리 DB 의 결제인지 확인하고, 결제사에서 다시 조회해 취소를 반영한다.
 * 같은 주문으로 여러 번, 동시에 불러도 결과가 같아야 한다. timeoutMs 를 넘기면 응답은 먼저 503 으로 나간다.
 */
export type ReconcileOrder = (orderId: string, options: { timeoutMs: number }) => Promise<ReconcileOutcome>;

/** reconcile.ts 의 결과를 웹훅 응답으로 줄인다. 환불만 기록되고 구독·플랜 반영이 남았으면 다시 받는다. */
export function toWebhookOutcome(result: ReconcileResult): ReconcileOutcome {
  if (result.kind === "payment_pending") return { kind: "pending" };
  if (shouldRetry(result)) return { kind: "unavailable" };
  return result as Extract<ReconcileResult, { kind: "unknown_order" | "unchanged" | "applied" | "mismatch" }>;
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

/** 주문을 다시 맞춘다. 시간을 넘기거나 실패하면 unavailable 로 답해 웹훅을 다시 받는다. */
export async function reconcileWithin(
  run: ReconcileOrder,
  orderId: string,
  timeoutMs = RECONCILE_TIMEOUT_MS,
): Promise<ReconcileOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<ReconcileOutcome>((resolve) => {
    timer = setTimeout(() => {
      console.warn(`[webhook:portone] 처리 시간 초과 (order=${JSON.stringify(orderId)})`);
      resolve({ kind: "unavailable" });
    }, timeoutMs);
  });
  try {
    return await Promise.race([run(orderId, { timeoutMs }), timeout]);
  } catch (error) {
    // 오류 문구에 결제 정보가 섞일 수 있어 종류만 남긴다.
    const { code, name } = asObject(error) ?? {};
    console.error(`[webhook:portone] 처리 실패 (order=${JSON.stringify(orderId)}, ${String(code ?? name ?? "unknown")})`);
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
