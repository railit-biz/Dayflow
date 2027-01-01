"use client";
// useUserPlan — 클라 측 사용자 플랜 조회 훅 (React Query only, Zustand 캐시 없음).
import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthView } from "@/data/auth";
import { cancelBilling, getBilling } from "@/lib/billing/client";
import { useCheckout } from "@/lib/payments/useCheckout";
import type { CheckoutBilling } from "@/lib/payments/types";
import { createClient } from "@/lib/supabase/client";
import { queryKeys } from "@/server/keys";
import { useDataModeStore } from "@/store/dataMode";
import { DEFAULT_USER_PLAN, confirmedBilling, getPlanAccess, requirePlanRow, type UserPlan } from "./types";

// Supabase env 미설정(mock/guest) 시엔 네트워크 호출 없이 free 로 폴백.
const SUPABASE_CONFIGURED = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export async function fetchUserPlanClient(): Promise<UserPlan> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("플랜을 확인할 계정이 없습니다.");

  const { data, error } = await supabase
    .from("profiles")
    .select("plan, plan_updated_at")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;
  return requirePlanRow(data);
}

export interface UseUserPlanResult {
  plan: UserPlan;
  isPro: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

function usePlanQuery(enabled = SUPABASE_CONFIGURED) {
  return useQuery({
    queryKey: queryKeys.userPlan,
    queryFn: fetchUserPlanClient,
    enabled,
    staleTime: 5 * 60_000, // 플랜은 자주 안 바뀜 — 5분 신선.
  });
}

export function useUserPlan(): UseUserPlanResult {
  const query = usePlanQuery();
  const plan = query.data ?? DEFAULT_USER_PLAN;
  return {
    plan,
    isPro: plan.tier === "pro",
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}

type PlanAccount = Pick<AuthView, "status" | "user">;

export function usePlanAccess({ status, user }: PlanAccount) {
  const mode = useDataModeStore((state) => state.mode);
  const configured = mode === "live" && SUPABASE_CONFIGURED;
  const liveAccount = configured && status === "authed" && !!user;
  const query = usePlanQuery(liveAccount);
  const access = getPlanAccess({
    liveAccount,
    checkingAccount: configured && status === "unknown",
    tier: query.data?.tier,
    fetching: query.isFetching,
    error: query.isError,
  });

  return { access, liveAccount, retry: () => void query.refetch() };
}

class BillingError extends Error {
  constructor(readonly status: number) {
    super("구독 상태를 불러오지 못했습니다.");
  }
}

async function fetchBilling() {
  const result = await getBilling();
  if (!result.ok) throw new BillingError(result.status);
  return result.data;
}

function useBillingQuery(enabled: boolean, staleTime = 60_000) {
  return useQuery({ queryKey: queryKeys.billing, queryFn: fetchBilling, enabled, staleTime, retry: false });
}

/** 무료 계정의 업그레이드 안내에 쓸 결제 정보. 확인 전이거나 실패하면 null 이고, 결제 화면과 같은 캐시를 읽는다. */
export function useOfferSummary(account: PlanAccount) {
  const { access } = usePlanAccess(account);
  // 안내 한 줄에만 쓰므로 플랜과 같은 간격으로만 다시 묻는다.
  const query = useBillingQuery(access === "free", 5 * 60_000);
  return access === "free" ? confirmedBilling(access, query) : null;
}

/** 결제 화면과 같은 캐시에서 읽는 구독 상태. 확인 전이거나 실패하면 null. */
export function useBillingSummary(account: PlanAccount) {
  const { access } = usePlanAccess(account);
  const query = useBillingQuery(access === "free" || access === "pro");
  return confirmedBilling(access, query);
}

/** 플랜과 자동결제 상태, 결제 수단 등록·변경·해지. 설정(PC)과 업그레이드 시트·프로필(모바일)이 함께 쓴다. */
export function usePlanCheckout(account: PlanAccount) {
  const client = useQueryClient();
  const { access, retry } = usePlanAccess(account);
  const known = access === "free" || access === "pro";
  const query = useBillingQuery(known);
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: queryKeys.userPlan });
    void client.invalidateQueries({ queryKey: queryKeys.billing });
  }, [client]);
  const { busy, notice, start, changeCard } = useCheckout(refresh);
  const summary = confirmedBilling(access, query);
  // 결제를 아직 열지 않은 환경(501)이면 구독 정보가 없는 것이지 오류가 아니다.
  const closed = query.error instanceof BillingError && query.error.status === 501;

  const checkout = (billing: CheckoutBilling) => {
    if (access === "free" && summary && !summary.pending) void start(billing, summary.trialAvailable ? "trial" : "charge");
  };
  const resume = () => {
    if (summary?.status === "canceled" && summary.billing) void start(summary.billing, "resume");
  };
  const cancel = async (): Promise<string | null> => {
    const result = await cancelBilling();
    if (result.ok) client.setQueryData(queryKeys.billing, result.data);
    refresh();
    if (result.ok) return null;
    if (result.reason === "not_subscribed") return "이미 해지했거나 끝난 구독이에요.";
    return result.reason === "payment_in_progress"
      ? "결제를 처리하고 있어 지금은 해지할 수 없어요. 잠시 후 다시 시도해 주세요."
      : "해지하지 못했어요. 잠시 후 다시 시도해 주세요.";
  };

  return {
    access, retry, busy, notice, checkout, resume, changeCard, cancel, summary, closed,
    billingError: known && query.isError && !closed,
    retryBilling: () => void query.refetch(),
  };
}

export type PlanCheckout = ReturnType<typeof usePlanCheckout>;
