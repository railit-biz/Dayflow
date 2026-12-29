import "server-only";
// 0019_billing 테이블을 service_role 로 읽고 쓰는 저장소. 결제 서버 라우트에서만 쓴다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import type { CheckoutBilling } from "@/lib/payments/types";
import { BILLING_STATUSES, type BillingStatus, type BillingSubscription, type SubscriptionPatch } from "./cycle";
import type { BillingStore, StoredPayment } from "./service";

type Row = Database["public"]["Tables"]["billing_subscriptions"]["Row"];
type Update = Database["public"]["Tables"]["billing_subscriptions"]["Update"];
type PaymentRow = Database["public"]["Tables"]["billing_payments"]["Row"];

/** 반영이 남은 환불을 찾을 때 읽는 행 수. 일부만 환불한 결제도 섞여 있어 넉넉하게 읽고 거른다. */
const REFUND_SCAN = 500;
const RENEWING: BillingStatus[] = ["trialing", "active", "past_due"];

function toBilling(value: string | null): CheckoutBilling | null {
  return value === "month" || value === "year" ? value : null;
}

function toStatus(value: string): BillingStatus {
  return (BILLING_STATUSES as readonly string[]).includes(value) ? (value as BillingStatus) : "none";
}

export function fromRow(row: Row): BillingSubscription {
  return {
    userId: row.user_id,
    customerKey: row.customer_key,
    billing: toBilling(row.billing),
    status: toStatus(row.status),
    billingKey: row.billing_key,
    cardLabel: row.card_label,
    trialUsed: row.trial_used,
    currentPeriodEnd: row.current_period_end,
    nextChargeAt: row.next_charge_at,
    failedCount: row.failed_count,
    pendingOrderId: row.pending_order_id,
    planOffAt: row.plan_off_at,
    cancelRequestedAt: row.cancel_requested_at,
    updatedAt: row.updated_at,
  };
}

export function fromPaymentRow(row: PaymentRow): StoredPayment {
  return {
    orderId: row.order_id,
    userId: row.user_id,
    billing: row.billing === "year" ? "year" : "month",
    amount: row.amount,
    status: row.status === "done" || row.status === "failed" ? row.status : "pending",
    paymentKey: row.payment_key,
    approvedAt: row.approved_at,
    periodEnd: row.period_end,
    refundedAmount: row.refunded_amount,
    refundedAt: row.refunded_at,
    refundAppliedAt: row.refund_applied_at,
    receiptUrl: row.receipt_url,
    createdAt: row.created_at,
  };
}

export function toUpdate(patch: SubscriptionPatch): Update {
  const update: Update = {};
  if (patch.billing !== undefined) update.billing = patch.billing;
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.billingKey !== undefined) update.billing_key = patch.billingKey;
  if (patch.cardLabel !== undefined) update.card_label = patch.cardLabel;
  if (patch.trialUsed !== undefined) update.trial_used = patch.trialUsed;
  if (patch.currentPeriodEnd !== undefined) update.current_period_end = patch.currentPeriodEnd;
  if (patch.nextChargeAt !== undefined) update.next_charge_at = patch.nextChargeAt;
  if (patch.failedCount !== undefined) update.failed_count = patch.failedCount;
  if (patch.pendingOrderId !== undefined) update.pending_order_id = patch.pendingOrderId;
  if (patch.planOffAt !== undefined) update.plan_off_at = patch.planOffAt;
  if (patch.cancelRequestedAt !== undefined) update.cancel_requested_at = patch.cancelRequestedAt;
  return update;
}

export function createSupabaseBillingStore(admin: SupabaseClient<Database>): BillingStore {
  const table = () => admin.from("billing_subscriptions");

  async function get(userId: string) {
    const { data, error } = await table().select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data ? fromRow(data) : null;
  }

  return {
    get,

    async create(userId, customerKey) {
      // 동시에 두 번 만들어도 먼저 들어간 고객 키를 쓴다.
      const { error } = await table().upsert({ user_id: userId, customer_key: customerKey }, {
        onConflict: "user_id",
        ignoreDuplicates: true,
      });
      if (error) throw error;
      const sub = await get(userId);
      if (!sub) throw new Error("billing subscription missing after insert");
      return sub;
    },

    async update(userId, patch, guard = {}) {
      let query = table().update(toUpdate(patch)).eq("user_id", userId);
      // 조건 필드가 지금 값과 같을 때만 바꾼다. null 은 IS NULL 로 비교해야 한다.
      const columns = {
        pending_order_id: guard.pendingOrderId,
        status: guard.status,
        billing_key: guard.billingKey,
        next_charge_at: guard.nextChargeAt,
        plan_off_at: guard.planOffAt,
        cancel_requested_at: guard.cancelRequestedAt,
        updated_at: guard.updatedAt,
      };
      for (const [column, value] of Object.entries(columns)) {
        if (value === undefined) continue;
        query = value === null ? query.is(column, null) : query.eq(column, value);
      }
      const { data, error } = await query.select("user_id");
      if (error) throw error;
      return (data ?? []).length > 0;
    },

    async due(now, limit) {
      const at = now.toISOString();
      const { data, error } = await table()
        .select("*")
        .not("billing_key", "is", null)
        .or(`and(status.in.(${RENEWING.join(",")}),next_charge_at.lte.${at}),pending_order_id.not.is.null`)
        .order("next_charge_at", { ascending: true, nullsFirst: true })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(fromRow);
    },

    async ending(now, limit) {
      const { data, error } = await table()
        .select("*")
        .or(`and(status.eq.canceled,current_period_end.lte.${now.toISOString()}),plan_off_at.not.is.null`)
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(fromRow);
    },

    async logPayment({ orderId, userId, billing, amount }) {
      // 같은 주문을 다시 물을 때도 부르므로 이미 있으면 그대로 둔다.
      const { error } = await admin.from("billing_payments")
        .upsert({ order_id: orderId, user_id: userId, billing, amount }, { onConflict: "order_id", ignoreDuplicates: true });
      if (error) throw error;
    },

    async finishPayment(orderId, result) {
      const update = result.status === "done"
        ? {
            status: "done",
            payment_key: result.paymentKey,
            approved_at: result.approvedAt,
            period_end: result.periodEnd,
            receipt_url: result.receiptUrl,
          }
        : { status: "failed", failure_code: result.code, failure_message: result.message };
      const { error } = await admin.from("billing_payments").update(update).eq("order_id", orderId).neq("status", "done");
      if (error) throw error;
    },

    async email(userId) {
      const { data } = await admin.auth.admin.getUserById(userId);
      return data.user?.email ?? undefined;
    },

    async payment(orderId) {
      const { data, error } = await admin.from("billing_payments").select("*").eq("order_id", orderId).maybeSingle();
      if (error) throw error;
      return data ? fromPaymentRow(data) : null;
    },

    async firstAttemptAt(userId, since) {
      const { data, error } = await admin.from("billing_payments")
        .select("created_at")
        .eq("user_id", userId)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: true })
        .limit(1);
      if (error) throw error;
      return data?.[0]?.created_at ?? null;
    },

    async lastPaid(userId) {
      const { data, error } = await admin.from("billing_payments")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "done")
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ? fromPaymentRow(data[0]) : null;
    },

    async unappliedRefunds(limit) {
      // PostgREST 는 두 열을 서로 비교하지 못해 전액인지는 읽은 뒤에 거른다.
      const { data, error } = await admin.from("billing_payments")
        .select("order_id, amount, refunded_amount")
        .gt("refunded_amount", 0)
        .is("refund_applied_at", null)
        .order("refunded_at", { ascending: false })
        .limit(REFUND_SCAN);
      if (error) throw error;
      return (data ?? []).filter((row) => row.refunded_amount === row.amount).slice(0, limit).map((row) => row.order_id);
    },

    async recordRefunds(orderId, refunds) {
      const { data, error } = await admin.rpc("billing_record_refunds", {
        p_order_id: orderId,
        p_refunds: refunds.map((refund) => ({
          transaction_key: refund.transactionKey,
          amount: refund.amount,
          reason: refund.reason,
          canceled_at: refund.canceledAt,
        })),
      });
      if (error) throw error;
      const row = data?.[0];
      if (!row) throw new Error("billing_record_refunds returned nothing");
      return { refundedAmount: row.refunded_amount, refundedAt: row.refunded_at, added: row.added };
    },

    async markRefundApplied(orderId, at) {
      const { error } = await admin.from("billing_payments").update({ refund_applied_at: at.toISOString() }).eq("order_id", orderId);
      if (error) throw error;
    },
  };
}
