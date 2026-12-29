import { useInfiniteQuery } from "@tanstack/react-query";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import { getPayments } from "@/lib/billing/client";
import type { PaymentItem } from "@/lib/billing/history";
import { queryKeys } from "@/server/keys";

class HistoryError extends Error {
  constructor(readonly reason: string) {
    super("결제 내역을 불러오지 못했습니다.");
  }
}

async function fetchPayments({ pageParam }: { pageParam: string | null }) {
  const result = await getPayments(pageParam);
  if (!result.ok) throw new HistoryError(result.reason);
  return result.data;
}

export type PaymentHistoryAccount = Pick<PlanCheckout, "access" | "summary" | "closed" | "billingError">;

export interface PaymentHistoryState {
  status: "loading" | "error" | "ready";
  items: PaymentItem[];
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  /** 이미 조회 중이라 더 누를 수 없는 상태 */
  busy: boolean;
  retry: () => void;
  loadMore: () => void;
}

/** 결제 내역 조회. 데모·비로그인·결제 미설정처럼 보여 줄 수 없는 환경이면 null. */
export function usePaymentHistory({ access, summary, closed, billingError }: PaymentHistoryAccount): PaymentHistoryState | null {
  const known = (access === "free" || access === "pro") && !closed;
  const query = useInfiniteQuery({
    queryKey: queryKeys.payments,
    queryFn: fetchPayments,
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // 결제가 열린 환경인지 구독 조회로 먼저 확인해, 닫힌 환경에서 영역이 잠깐 나타났다 사라지지 않게 한다.
    enabled: known && (!!summary || billingError),
    staleTime: 60_000,
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.payments) ?? [];

  if (!known) return null;
  if (!query.data && query.fetchStatus === "idle" && !query.isError) return null;
  if (query.error instanceof HistoryError && query.error.reason === "not_configured") return null;
  // 자동결제 구독이 없는 Pro 는 예전 결제사로 결제했거나 운영자가 직접 준 사람이다. "결제 내역이 없어요"는 사실과 달라 보이지 않게 한다.
  const paidElsewhere = access === "pro" && (!summary || summary.status === "none" || summary.status === "expired");
  if (query.data && !items.length && paidElsewhere) return null;

  return {
    status: query.data ? "ready" : query.isError ? "error" : "loading",
    items,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    moreFailed: query.isFetchNextPageError,
    busy: query.isFetching,
    retry: () => void query.refetch(),
    loadMore: () => void query.fetchNextPage(),
  };
}
