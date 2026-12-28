import "server-only";
// 0019_billing 테이블을 service_role 로 읽고 쓰는 저장소. 결제 서버 라우트에서만 쓴다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import type { CheckoutBilling } from "@/lib/payments/types";
import { BILLING_STATUSES, type BillingStatus, type BillingSubscription, type SubscriptionPatch } from "./cycle";
import type { BillingStore } from "./service";

type Row = Database["public"]["Tables"]["billing_subscriptions"]["Row"];
type Update = Database["public"]["Tables"]["billing_subscriptions"]["Update"];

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
        .eq("status", "canceled")
        .lte("current_period_end", now.toISOString())
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(fromRow);
    },

    async logPayment({ orderId, userId, billing, amount }) {
      const { error } = await admin.from("billing_payments").insert({ order_id: orderId, user_id: userId, billing, amount });
      if (error) throw error;
    },

    async finishPayment(orderId, result) {
      const update = result.status === "done"
        ? { status: "done", payment_key: result.paymentKey, approved_at: result.approvedAt, period_end: result.periodEnd }
        : { status: "failed", failure_code: result.code, failure_message: result.message };
      const { error } = await admin.from("billing_payments").update(update).eq("order_id", orderId);
      if (error) throw error;
    },

    async email(userId) {
      const { data } = await admin.auth.admin.getUserById(userId);
      return data.user?.email ?? undefined;
    },
  };
}
