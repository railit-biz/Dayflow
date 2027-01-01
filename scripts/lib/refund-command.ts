// 환불 스크립트(scripts/refund.ts)의 본체. DB·결제사·출력을 주입받아 테스트가 같은 코드를 쓴다.
import { parseArgs } from "node:util";
import { addPeriod } from "@/lib/billing/cycle";
import {
  endProAfterPartialRefund,
  inspectOrder,
  isFailure,
  reconcileOrder,
  shouldRetry,
  type RefundDeps,
  type ReconcileResult,
} from "@/lib/billing/reconcile";
import { PORTONE_KEYS, usesPortone } from "@/lib/billing/portone";
import { quoteRefund, refundIdempotencyKey, REFUND_WINDOW_DAYS } from "@/lib/billing/refund";
import type { TossPayment } from "@/lib/billing/toss";
import { formatPrice } from "@/lib/payments/pricing";

export const USAGE = `사용법
  pnpm billing:refund <주문번호> --env <환경 파일> (--unused | --used) [--keep-pro | --end-pro] [--execute]
  pnpm billing:refund <주문번호> --env <환경 파일> --sync [--end-pro] [--execute]

  기본은 조회와 계산만 해요. --execute 를 적어야 실제로 취소하고 DB 에 써요.

  --env <파일>      Supabase·결제사 키를 읽을 파일. 이 파일의 값만 써요.
  --live            라이브 키일 때 꼭 적어요.
  --unused          결제 뒤 Pro 를 쓰지 않았어요. 전액을 환불해요.
  --used            Pro 를 썼어요. 이용한 날만큼 빼고 환불해요.
  --keep-pro        일부만 환불하고 Pro 는 그대로 둬요.
  --end-pro         일부만 환불하고 Pro 도 바로 끝내요.
  --amount <원>     환불할 금액을 직접 정해요. 결제한 지 ${REFUND_WINDOW_DAYS}일이 지났으면 꼭 적어요. --reason 도 필요해요.
  --refunded <원>   --amount 와 함께, 지금까지 환불된 금액을 적어요(기본 0). 실제와 다르면 멈춰요.
  --reason <사유>   결제사에 남길 취소 사유(200자까지).
  --sync            결제사에서 이미 취소한 결제를 DB 에만 반영해요. 취소를 요청하지 않아요.`;

export interface RefundOptions {
  orderId: string;
  env: string;
  live: boolean;
  execute: boolean;
  sync: boolean;
  used: boolean;
  pro?: "keep" | "end";
  amount?: number;
  refunded: number;
  reason?: string;
}

type Parsed = { ok: true; options: RefundOptions } | { ok: false; message: string };

function won(value: string | undefined): number | null | undefined {
  if (value === undefined) return undefined;
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

export function parseRefundArgs(argv: string[]): Parsed {
  const fail = (message: string): Parsed => ({ ok: false, message });
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        env: { type: "string" }, live: { type: "boolean" }, execute: { type: "boolean" }, sync: { type: "boolean" },
        used: { type: "boolean" }, unused: { type: "boolean" }, "keep-pro": { type: "boolean" }, "end-pro": { type: "boolean" },
        amount: { type: "string" }, refunded: { type: "string" }, reason: { type: "string" },
      },
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  const { values, positionals } = parsed;
  if (positionals.length !== 1) return fail("주문번호를 하나 적어 주세요.");
  if (!values.env) return fail("--env 로 환경 파일을 적어 주세요. 자동으로 읽는 파일은 없어요.");
  if (values["keep-pro"] && values["end-pro"]) return fail("--keep-pro 와 --end-pro 중 하나만 적어 주세요.");
  const amount = won(values.amount);
  const refunded = won(values.refunded);
  const reason = values.reason?.trim();
  if (amount === null || amount === 0) return fail("--amount 는 1 이상의 정수(원)로 적어 주세요.");
  if (refunded === null) return fail("--refunded 는 0 이상의 정수(원)로 적어 주세요.");
  if (reason !== undefined && (!reason || reason.length > 200)) return fail("--reason 은 1~200자로 적어 주세요.");
  if (values.sync) {
    const extra = [values.used, values.unused, values["keep-pro"], values.amount, values.refunded, values.reason];
    if (extra.some((value) => value !== undefined)) return fail("--sync 에는 --end-pro 와 --execute 만 함께 쓸 수 있어요.");
  } else {
    if (!!values.used === !!values.unused) return fail("--unused 와 --used 중 하나를 적어 주세요.");
    if (amount !== undefined && !reason) return fail("--amount 로 금액을 정할 때는 --reason 도 적어 주세요.");
    if (refunded !== undefined && amount === undefined) return fail("--refunded 는 --amount 와 함께 써요.");
  }
  return {
    ok: true,
    options: {
      orderId: positionals[0],
      env: values.env,
      live: !!values.live,
      execute: !!values.execute,
      sync: !!values.sync,
      used: !!values.used,
      pro: values["keep-pro"] ? "keep" : values["end-pro"] ? "end" : undefined,
      amount,
      refunded: refunded ?? 0,
      reason,
    },
  };
}

const DB_KEYS = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
/** 결제사를 정하는 변수. 파일에 없는 값은 비워 셸에 남은 다른 결제사 키를 쓰지 않게 한다. */
const PROVIDER_KEYS = ["TOSS_SECRET_KEY", ...PORTONE_KEYS, "PORTONE_TEST"];
export type RefundEnv = Record<string, string>;

/** 프로젝트 주소 앞 네 글자만 남긴다. 어느 DB 인지 구분할 수 있으면 된다. */
export function maskHost(host: string): string {
  const [name, ...rest] = host.split(".");
  return rest.length > 1 && name.length > 4 ? [name.slice(0, 4) + "****", ...rest].join(".") : host;
}

/** 환경 파일의 값을 확인하고 어디에 연결하는지 알려 준다. 키 값은 돌려주는 문구에 넣지 않는다. */
export function checkTarget(
  values: Record<string, string | undefined>,
  live: boolean,
): { ok: true; env: RefundEnv; summary: string } | { ok: false; message: string } {
  const portone = usesPortone(values);
  const keys = [...DB_KEYS, ...(portone ? PORTONE_KEYS : ["TOSS_SECRET_KEY"])];
  const missing = keys.filter((key) => !values[key]);
  if (missing.length) return { ok: false, message: `환경 파일에 ${missing.join(", ")} 이(가) 없어요.` };
  const env: RefundEnv = Object.fromEntries([...DB_KEYS, ...PROVIDER_KEYS].map((key) => [key, values[key] ?? ""]));
  if (!URL.canParse(env.NEXT_PUBLIC_SUPABASE_URL)) return { ok: false, message: "NEXT_PUBLIC_SUPABASE_URL 이 주소가 아니에요." };
  const kind = portone ? (env.PORTONE_TEST === "1" ? "test" : "live") : /^(live|test)_/.exec(env.TOSS_SECRET_KEY)?.[1];
  const summary = `대상: Supabase ${maskHost(new URL(env.NEXT_PUBLIC_SUPABASE_URL).host)} · ${portone ? "포트원" : "토스"} ${kind ?? "알 수 없는"} 키`;
  if (!kind) return { ok: false, message: `${summary}\nTOSS_SECRET_KEY 가 test_ 나 live_ 로 시작하지 않아요.` };
  if (kind === "live" && !live) return { ok: false, message: `${summary}\n라이브 키예요. 실제 결제를 다루려면 --live 를 적어 주세요.` };
  if (kind === "test" && live) return { ok: false, message: `${summary}\n--live 를 적었지만 테스트 키예요. 환경 파일을 확인해 주세요.` };
  return { ok: true, env, summary };
}

const MISMATCH = {
  not_found: "결제사에 없는 결제예요. 테스트·라이브 키를 바꿔 쓰지 않았는지 확인해 주세요",
  order_id: "결제사가 다른 주문을 돌려줬어요",
  payment_key: "결제 키가 우리 기록과 달라요",
  amount: "결제 금액이 우리 기록과 달라요",
  status: "승인된 결제로 기록돼 있지 않아요",
  cancels: "결제사의 취소 목록과 잔액이 맞지 않아요",
} as const;

export function describeResult(result: ReconcileResult): string {
  switch (result.kind) {
    case "unknown_order": return "우리 DB 에 없는 주문이에요.";
    case "payment_pending": return "승인 결과를 아직 DB 에 반영하지 못한 결제예요. 다음 청구 작업이 끝난 뒤 다시 실행해 주세요.";
    case "toss_unavailable": return `결제사에서 결제를 조회하지 못했어요(${result.reason}). 다시 실행해 주세요.`;
    case "mismatch": return `${MISMATCH[result.reason]}. 반영하지 않았어요.`;
    case "charge_in_progress": return "환불은 기록했지만 다른 청구가 진행 중이라 구독은 아직 그대로예요. 청구 작업이 끝난 뒤 다시 반영해야 해요.";
    case "apply_failed": return `환불은 기록했지만 ${result.step === "plan" ? "플랜" : "구독"}을 바꾸지 못했어요.`;
    case "store_error": return "DB 에 반영하지 못했어요.";
    case "unchanged": return `이미 모두 반영돼 있어요(환불 합계 ${formatPrice(result.refundedAmount)}).`;
    case "applied":
      return `환불 합계 ${formatPrice(result.refundedAmount)}을 반영했어요. ${result.pro === "ended" ? "Pro 를 끝냈어요." : "구독은 그대로예요."}`;
  }
}

/** 명령 하나를 실행한다. 마쳤으면 0, 거절하거나 실패하면 1. */
export async function runRefund(deps: RefundDeps, options: RefundOptions, print: (line: string) => void): Promise<0 | 1> {
  const { orderId } = options;
  const refuse = (message: string): 1 => {
    print(message);
    return 1;
  };

  /** 결제사의 취소를 DB 에 반영하고, 일부만 환불했으면 요청에 따라 Pro 를 끝낸다. */
  async function finish(endPro: boolean): Promise<0 | 1> {
    let result = await reconcileOrder(deps, orderId);
    print(describeResult(result));
    if (endPro && (result.kind === "applied" || result.kind === "unchanged") && !result.full) {
      result = await endProAfterPartialRefund(deps, orderId);
      print(describeResult(result));
    }
    if (shouldRetry(result)) print("환불 자체는 끝났어요. 같은 주문으로 --sync" + (endPro ? " --end-pro" : "") + " --execute 를 실행하면 나머지를 마저 반영해요.");
    return result.kind === "applied" || result.kind === "unchanged" ? 0 : 1;
  }

  const seen = await inspectOrder(deps, orderId);
  if (isFailure(seen)) return refuse(describeResult(seen));
  const { payment, remote, canceled } = seen;
  print(`주문 ${orderId} · 결제 ${formatPrice(payment.amount)} · 결제사 상태 ${remote.status}`);
  print(`환불된 금액: 결제사 ${formatPrice(canceled)} / DB ${formatPrice(payment.refundedAmount)}`);

  if (options.sync) {
    if (!canceled) return refuse("결제사에 취소 기록이 없어요. 반영할 내용이 없어요.");
    if (!options.execute) {
      print("미리 보기예요. --execute 를 적으면 결제사의 취소를 DB 에 반영해요.");
      return 0;
    }
    return finish(options.pro === "end");
  }

  const approvedAt = remote.approvedAt ?? payment.approvedAt;
  if (!["DONE", "PARTIAL_CANCELED", "CANCELED"].includes(remote.status) || !approvedAt) return refuse("승인된 결제가 아니라 환불할 수 없어요.");
  const approved = new Date(approvedAt);
  const quote = quoteRefund({
    amount: payment.amount,
    refunded: canceled,
    approvedAt: approved,
    periodEnd: payment.periodEnd ? new Date(payment.periodEnd) : addPeriod(approved, payment.billing),
    now: deps.now(),
    used: options.used,
  });
  print(`결제한 지 ${quote.daysSincePaid}일 · 이용 ${quote.usedDays}일 / 기간 ${quote.periodDays}일 · 이용분 ${formatPrice(quote.deduction)}`);
  print(`약관대로 계산한 금액: ${formatPrice(quote.refundNow)} (남은 금액 ${formatPrice(quote.remaining)})`);

  if (!quote.withinWindow && options.amount === undefined) {
    return refuse(`결제한 지 ${REFUND_WINDOW_DAYS}일이 지났어요. 환불하려면 --amount 와 --reason 을 직접 적어 주세요. 이미 취소한 결제라면 --sync 를 쓰세요.`);
  }
  if (options.amount !== undefined && options.refunded !== canceled) {
    return refuse(`이미 ${formatPrice(canceled)}이 환불됐어요. 더 환불하려는 게 맞으면 --refunded ${canceled} 을 적고, DB 반영만 남았으면 --sync 를 쓰세요.`);
  }
  const amount = options.amount ?? quote.refundNow;
  if (amount > quote.remaining) return refuse(`남은 금액 ${formatPrice(quote.remaining)}보다 많이 환불할 수 없어요.`);
  if (!amount && !canceled) return refuse("환불할 금액이 없어요.");
  const full = canceled + amount === payment.amount;
  if (full && options.pro === "keep") return refuse("전액을 환불하면 Pro 도 끝나요. --keep-pro 를 빼 주세요.");
  if (!full && !options.pro) return refuse("일부만 환불하는 결제예요. --keep-pro 와 --end-pro 중 하나를 적어 주세요.");
  if (amount > 0 && amount < quote.remaining && remote.isPartialCancelable === false) return refuse("부분 취소를 할 수 없는 결제예요.");

  const pro = full || options.pro === "end" ? "이 결제로 쓰는 Pro 를 끝내요" : "Pro 는 그대로 둬요";
  print(`환불할 금액: ${formatPrice(amount)} (${full ? "전액" : "일부"}) · ${pro}`);
  if (!options.execute) {
    print("미리 보기예요. 아무것도 바꾸지 않았어요. --execute 를 적으면 실제로 환불해요.");
    return 0;
  }

  if (amount > 0) {
    const reason = options.reason ?? (options.used ? "고객 요청 환불(이용분 제외)" : "고객 요청 환불(미사용)");
    const problem = await cancelOnce(deps, remote, { amount, reason, remaining: quote.remaining });
    if (problem) return refuse(problem);
    print(`결제사에서 ${formatPrice(amount)}을 취소했어요.`);
  } else {
    print("약관대로 돌려줄 금액은 이미 환불돼 있어요. 결제사에 다시 요청하지 않고 DB 만 맞춰요.");
  }
  return finish(options.pro === "end");
}

/** 취소를 요청한다. 성공했으면 null. 응답이 실패나 모름이면 잔액을 조회해 실제로 취소됐는지 확인한다. */
async function cancelOnce(
  deps: RefundDeps,
  payment: TossPayment,
  { amount, reason, remaining }: { amount: number; reason: string; remaining: number },
): Promise<string | null> {
  const result = await deps.toss.cancelPayment({
    paymentKey: payment.paymentKey,
    reason,
    amount,
    remaining,
    idempotencyKey: refundIdempotencyKey(payment.orderId, remaining, amount),
  });
  if (result.ok) return null;
  const cause = result.kind === "rejected" ? `${result.code} ${result.message}`.trim() : result.reason;
  const lookup = await deps.toss.paymentByKey(payment.paymentKey);
  if (!lookup.ok) return `취소 결과를 확인하지 못했어요(${cause}). 같은 명령을 다시 실행하면 먼저 조회하고, 이미 취소됐으면 다시 취소하지 않아요.`;
  const balance = lookup.data.balanceAmount;
  if (balance === remaining - amount) return null;
  if (balance !== remaining) return `그사이 다른 취소가 있었어요(남은 금액 ${balance}원). --sync 로 반영한 뒤 다시 계산해 주세요.`;
  return result.kind === "rejected"
    ? `결제사가 취소를 거절했어요: ${cause}. 계속 거절되면 결제사 관리자 화면에서 취소한 뒤 --sync 로 반영해 주세요.`
    : `아직 취소되지 않았어요(${cause}). 처리 중일 수 있으니 잠시 뒤 같은 명령을 다시 실행해 주세요. 두 번 환불되지 않아요.`;
}
