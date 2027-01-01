import { TRIAL_DAYS } from "@/lib/payments/pricing";
// 환불 테스트용 가짜 DB·결제사. 실제 저장소의 조건부 갱신과 결제사(포트원)의 빌링키·취소 규칙을 흉내 낸다.
import type { PlanTier } from "@/data/plan/types";
import { isRenewing, type BillingSubscription } from "@/lib/billing/cycle";
import { createBillingService, type BillingDeps, type BillingStore, type StoredPayment, type UpdateGuard } from "@/lib/billing/service";
import type { IssuedBillingKey, GatewayCancel, PaymentGateway, GatewayPayment, GatewayResult } from "@/lib/billing/gateway";

export const DAY = 86_400_000;
export const START = new Date("2026-12-23T03:00:00Z");
export const account = { userId: "user-1", email: "local@example.invalid", tier: "free" as PlanTier };

type StoreMethod = keyof BillingStore;

function memoryStore(now: () => Date) {
  const rows = new Map<string, BillingSubscription>();
  const payments = new Map<string, StoredPayment>();
  const refunds = new Map<string, { orderId: string; amount: number; canceledAt: string }>();
  let version = 0;
  /** 여기 적은 메서드는 한 번 실패한다. */
  const failOnce = new Set<StoreMethod>();
  const hit = (method: StoreMethod) => {
    if (failOnce.delete(method)) throw new Error(`db down: ${method}`);
  };
  const store: BillingStore = {
    async get(userId) {
      hit("get");
      const row = rows.get(userId);
      return row ? { ...row } : null;
    },
    async create(userId, customerKey) {
      if (!rows.has(userId)) {
        rows.set(userId, {
          userId, customerKey, billing: null, status: "none", billingKey: null, cardLabel: null, trialUsed: false,
          currentPeriodEnd: null, nextChargeAt: null, failedCount: 0, pendingOrderId: null, planOffAt: null, cancelRequestedAt: null, updatedAt: "v0",
        });
      }
      return { ...rows.get(userId)! };
    },
    async update(userId, patch, guard: UpdateGuard = {}) {
      hit("update");
      const row = rows.get(userId);
      if (!row) return false;
      for (const [field, value] of Object.entries(guard) as Array<[keyof UpdateGuard, unknown]>) {
        if (value !== undefined && row[field] !== value) return false;
      }
      // updated_at 트리거처럼 갱신할 때마다 달라진다.
      const next = { ...row, ...patch, updatedAt: `v${++version}` };
      if (isRenewing(next.status) && !next.billingKey) throw new Error("billing_subscriptions_key_when_renewing");
      // 0023 의 CHECK 제약과 같다.
      if (next.cancelRequestedAt && !next.pendingOrderId) throw new Error("billing_subscriptions_cancel_request_when_pending");
      rows.set(userId, next);
      return true;
    },
    async due(now, limit) {
      return [...rows.values()]
        .filter((row) => row.billingKey && ((isRenewing(row.status) && row.nextChargeAt && new Date(row.nextChargeAt) <= now) || row.pendingOrderId))
        .slice(0, limit).map((row) => ({ ...row }));
    },
    async ending(now, limit) {
      return [...rows.values()]
        .filter((row) => row.planOffAt || (row.status === "canceled" && row.currentPeriodEnd && new Date(row.currentPeriodEnd) <= now))
        .slice(0, limit).map((row) => ({ ...row }));
    },
    async logPayment(entry) {
      hit("logPayment");
      if (payments.has(entry.orderId)) return;
      payments.set(entry.orderId, {
        ...entry, status: "pending", paymentKey: null, approvedAt: null, periodEnd: null,
        refundedAmount: 0, refundedAt: null, refundAppliedAt: null, receiptUrl: null, createdAt: now().toISOString(),
      });
    },
    async finishPayment(orderId, result) {
      hit("finishPayment");
      const row = payments.get(orderId);
      if (!row || row.status === "done") return;
      payments.set(orderId, result.status === "done"
        ? { ...row, status: "done", paymentKey: result.paymentKey, approvedAt: result.approvedAt, periodEnd: result.periodEnd, receiptUrl: result.receiptUrl }
        : { ...row, status: "failed" });
    },
    async email() {
      return "local@example.invalid";
    },
    async payment(orderId) {
      hit("payment");
      const row = payments.get(orderId);
      return row ? { ...row } : null;
    },
    async firstAttemptAt(userId, since) {
      hit("firstAttemptAt");
      return [...payments.values()]
        .filter((row) => row.userId === userId && Date.parse(row.createdAt) >= since.getTime())
        .map((row) => row.createdAt).sort()[0] ?? null;
    },
    async lastPaid(userId) {
      const paid = [...payments.values()].filter((row) => row.userId === userId && row.status === "done");
      const last = paid.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).at(-1);
      return last ? { ...last } : null;
    },
    async unappliedRefunds(limit) {
      return [...payments.values()]
        .filter((row) => row.refundedAmount === row.amount && !row.refundAppliedAt)
        .slice(0, limit).map((row) => row.orderId);
    },
    async recordRefunds(orderId, entries) {
      hit("recordRefunds");
      const row = payments.get(orderId);
      if (!row || row.status !== "done") throw new Error("payment not refundable");
      let added = 0;
      for (const entry of entries) {
        const known = refunds.get(entry.transactionKey);
        if (known) {
          if (known.orderId !== orderId || known.amount !== entry.amount) throw new Error("refund conflict");
          continue;
        }
        refunds.set(entry.transactionKey, { orderId, amount: entry.amount, canceledAt: entry.canceledAt });
        added += 1;
      }
      const own = [...refunds.values()].filter((entry) => entry.orderId === orderId);
      const refundedAmount = own.reduce((sum, entry) => sum + entry.amount, 0);
      if (refundedAmount > row.amount) throw new Error("billing_payments_refunded_range");
      const refundedAt = own.map((entry) => entry.canceledAt).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) ?? null;
      payments.set(orderId, { ...row, refundedAmount, refundedAt });
      return { refundedAmount, refundedAt, added };
    },
    async markRefundApplied(orderId, at) {
      hit("markRefundApplied");
      payments.set(orderId, { ...payments.get(orderId)!, refundAppliedAt: at.toISOString() });
    },
  };
  return { store, rows, payments, refunds, failOnce };
}

const rejected = (status: number, code: string) => ({ ok: false, kind: "rejected", status, code, message: "" }) as const;
const lost = { ok: false, kind: "unknown", reason: "network" } as const;

function fakeGateway(now: () => Date) {
  const remote = new Map<string, GatewayPayment>();
  const canceled = new Map<string, GatewayResult<GatewayPayment>>();
  const charges: string[] = [];
  /** 주문마다 실제로 승인된 카드. */
  const chargedWith = new Map<string, string>();
  const cancels: Array<{ amount: number | undefined; reason: string; key: string }> = [];
  const deleted: string[] = [];
  /** 청구·취소의 다음 동작. lost: 처리됐지만 응답을 못 받음. down: 처리되지 않고 응답도 없음. stuck: 결제사에서 끝나지 않고 멈춤(finish 로 끝낸다). */
  const next: { charge?: "lost" | "down" | "stuck" | string; cancel?: "lost" | "down" | string; lookup?: "down"; issue?: "lost" | GatewayResult<IssuedBillingKey> } = {};
  let seq = 0;

  function cancelRemote(orderId: string, amount?: number, reason = "대시보드 취소") {
    const payment = remote.get(orderId)!;
    const cancelAmount = amount ?? payment.balanceAmount!;
    const entry: GatewayCancel = {
      cancelAmount, cancelReason: reason, canceledAt: now().toISOString(), transactionKey: `cancel_${++seq}`, cancelStatus: "DONE",
    };
    const balanceAmount = payment.balanceAmount! - cancelAmount;
    const updated = { ...payment, balanceAmount, status: balanceAmount === 0 ? "CANCELED" : "PARTIAL_CANCELED", cancels: [...payment.cancels ?? [], entry] };
    remote.set(orderId, updated);
    return updated;
  }
  const lookup = (found: GatewayPayment | undefined): GatewayResult<GatewayPayment> => {
    if (next.lookup === "down") return lost;
    return found ? { ok: true, data: { ...found } } : rejected(404, "NOT_FOUND_PAYMENT");
  };
  const gateway: PaymentGateway = {
    // authKey 가 곧 결제창이 발급한 빌링키다. 지운 키는 다시 받지 않는다.
    async issueBillingKey(authKey, customerKey) {
      const mode = next.issue;
      delete next.issue;
      if (mode) return mode === "lost" ? lost : mode;
      if (deleted.includes(authKey)) return rejected(409, "BILLING_KEY_ALREADY_DELETED");
      return { ok: true, data: { billingKey: authKey, customerKey, label: `카카오페이 · ${authKey}` } };
    },
    async chargeBillingKey(req) {
      // 늦게 다시 보낸 청구는 두 번 결제될 수 있다. 어떤 흐름에서도 같은 주문을 다시 보내면 안 된다.
      if (charges.includes(req.orderId)) throw new Error(`같은 주문을 다시 청구했다: ${req.orderId}`);
      charges.push(req.orderId);
      const mode = next.charge;
      delete next.charge;
      if (mode === "down") return lost;
      if (mode && mode !== "lost" && mode !== "stuck") return rejected(402, mode);
      if (deleted.includes(req.billingKey)) return rejected(404, "BILLING_KEY_NOT_FOUND");
      chargedWith.set(req.orderId, req.billingKey);
      const payment: GatewayPayment = {
        paymentKey: req.orderId, orderId: req.orderId, status: mode === "stuck" ? "IN_PROGRESS" : "DONE", totalAmount: req.amount, balanceAmount: req.amount,
        approvedAt: now().toISOString(), cancels: null, receipt: { url: `https://receipt.invalid/${req.orderId}` },
      };
      remote.set(req.orderId, payment);
      return mode ? lost : { ok: true, data: payment };
    },
    paymentByOrderId: async (orderId) => lookup(remote.get(orderId)),
    paymentByKey: async (key) => lookup([...remote.values()].find((payment) => payment.paymentKey === key)),
    async cancelPayment({ paymentKey, reason, amount, idempotencyKey }) {
      cancels.push({ amount, reason, key: idempotencyKey });
      const mode = next.cancel;
      delete next.cancel;
      if (mode === "down") return lost;
      if (mode && mode !== "lost") return rejected(403, mode);
      if (!canceled.has(idempotencyKey)) {
        const payment = [...remote.values()].find((entry) => entry.paymentKey === paymentKey)!;
        const result: GatewayResult<GatewayPayment> = payment.balanceAmount === 0
          ? rejected(400, "ALREADY_CANCELED_PAYMENT")
          : (amount ?? 0) > payment.balanceAmount!
            ? rejected(403, "NOT_CANCELABLE_AMOUNT")
            : { ok: true, data: cancelRemote(payment.orderId, amount, reason) };
        canceled.set(idempotencyKey, result);
      }
      return mode === "lost" ? lost : canceled.get(idempotencyKey)!;
    },
    async deleteBillingKey(key) {
      deleted.push(key);
      return { ok: true, data: null };
    },
  };
  const finish = (orderId: string, status: "DONE" | "ABORTED") => remote.set(orderId, { ...remote.get(orderId)!, status });
  return { gateway, remote, finish, charges, chargedWith, cancels, deleted, next, cancelRemote };
}

export function setup() {
  let clock = START;
  let orders = 0;
  const memory = memoryStore(() => clock);
  const fake = fakeGateway(() => clock);
  /** profiles 한 행. plan-sync 처럼 더 늦은 시각의 변경만 받고, 늦게 도착한 옛 변경은 할 일이 없는 것으로 본다. */
  const profile: { tier: PlanTier; at: number; down: boolean } = { tier: "free", at: 0, down: false };
  const deps: BillingDeps = {
    store: memory.store,
    gateway: fake.gateway,
    async setPlan(_userId, tier, at) {
      if (profile.down) return false;
      if (at.getTime() < profile.at) return true;
      Object.assign(profile, { tier, at: at.getTime() });
      return true;
    },
    now: () => clock,
    newOrderId: () => `pro_order_${String(++orders).padStart(4, "0")}`,
    newCustomerKey: () => "customer-key-0000-0000-0000",
  };
  const service = createBillingService(deps);
  return {
    ...memory, ...fake, deps, profile, service,
    row: () => memory.rows.get("user-1")!,
    payment: (order = "pro_order_0001") => memory.payments.get(order)!,
    now: () => clock,
    advance: (days: number) => { clock = new Date(clock.getTime() + days * DAY); },
    /** 화면을 열었을 때처럼 상태를 조회한 뒤의 플랜. */
    async openApp() {
      await service.status({ ...account, tier: profile.tier });
      return profile.tier;
    },
  };
}
export type Env = ReturnType<typeof setup>;

let authKeys = 0;
export const newAuthKey = () => `auth-key-${++authKeys}`;

export async function subscribe(env: Pick<Env, "service" | "profile">, billing: "month" | "year" = "month") {
  const prepared = await env.service.prepare({ ...account, tier: env.profile.tier }, billing);
  if (!prepared.ok) throw new Error(prepared.reason);
  return env.service.confirm({ ...account, tier: env.profile.tier }, { authKey: newAuthKey(), customerKey: prepared.customerKey, billing, ticket: prepared.ticket });
}

/** 체험이 끝나고 첫 결제(pro_order_0001)까지 마친 상태. */
export async function paidEnv(billing: "month" | "year" = "month") {
  const env = setup();
  await subscribe(env, billing);
  env.advance(TRIAL_DAYS);
  await env.service.runDue();
  return env;
}
