"use client";
import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState } from "@/components/ui";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import { getPayments } from "@/lib/billing/client";
import { describePayment, type PaymentItem } from "@/lib/billing/history";
import { queryKeys } from "@/server/keys";
import styles from "./PaymentHistory.module.css";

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

type PaymentHistoryProps = Pick<PlanCheckout, "access" | "summary" | "closed" | "billingError"> & {
  /** 놓이는 화면의 제목 단계. 설정(PC)은 h3, 프로필(모바일)은 h2. */
  heading?: "h2" | "h3";
};

/** 결제 내역. 설정(PC)과 프로필(모바일)이 함께 쓴다. 데모·비로그인·결제 미설정 환경에서는 그리지 않는다. */
export function PaymentHistory({ access, summary, closed, billingError, heading: Heading = "h3" }: PaymentHistoryProps) {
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
  const count = items.length;

  // "더 보기"가 사라져도 키보드·스크린 리더 위치를 잃지 않게 새로 나온 첫 결제로 옮긴다.
  const list = useRef<HTMLUListElement>(null);
  const focusFrom = useRef<number | null>(null);
  useEffect(() => {
    const index = focusFrom.current;
    if (index === null || count <= index) return;
    focusFrom.current = null;
    const row = list.current?.children[index];
    if (row instanceof HTMLElement) row.focus();
  }, [count]);

  const loadMore = () => {
    focusFrom.current = count;
    void query.fetchNextPage();
  };

  if (!known) return null;
  if (!query.data && query.fetchStatus === "idle" && !query.isError) return null;
  if (query.error instanceof HistoryError && query.error.reason === "not_configured") return null;
  // 자동결제 구독이 없는 Pro 는 예전 결제사로 결제했거나 운영자가 직접 준 사람이다. "결제 내역이 없어요"는 사실과 달라 보이지 않게 한다.
  const paidElsewhere = access === "pro" && (!summary || summary.status === "none" || summary.status === "expired");
  if (query.data && !count && paidElsewhere) return null;

  return (
    <section className={styles.box} aria-label="결제 내역">
      <Heading className={styles.title}>결제 내역</Heading>

      {!query.data ? (
        query.isError ? (
          <div className={styles.message}>
            <p className={styles.sub} role="alert">결제 내역을 불러오지 못했어요.</p>
            <Button size="sm" className={styles.touch} onClick={() => void query.refetch()}>다시 시도</Button>
          </div>
        ) : (
          <p className={styles.sub} role="status">결제 내역을 불러오고 있어요…</p>
        )
      ) : !count ? (
        <EmptyState compact title="아직 결제 내역이 없어요" description="결제하면 날짜와 금액, 영수증을 여기에서 볼 수 있어요." />
      ) : (
        <>
          <ul className={styles.list} ref={list}>
            {items.map((item) => <PaymentRow key={item.id} item={item} />)}
          </ul>
          {query.isFetchNextPageError && (
            <p className={styles.sub} role="alert">결제 내역을 더 불러오지 못했어요.</p>
          )}
          {query.hasNextPage && (
            <Button size="sm" block className={styles.touch} disabled={query.isFetching} onClick={loadMore}>
              {query.isFetchingNextPage ? "불러오는 중…" : query.isFetchNextPageError ? "다시 시도" : "더 보기"}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function PaymentRow({ item }: { item: PaymentItem }) {
  const view = describePayment(item);
  return (
    <li className={styles.row} tabIndex={-1}>
      <div className={styles.info}>
        <p className={styles.main}>
          <span>{view.date}</span>
          <Badge tone={view.tone}>{view.label}</Badge>
        </p>
        <p className={styles.sub}>{view.plan}</p>
        {view.refund && <p className={styles.sub}>{view.refund}</p>}
      </div>
      <div className={styles.side}>
        <span className={styles.amount}>{view.amount}</span>
        {item.receiptUrl && (
          <Button
            href={item.receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="sm"
            className={styles.touch}
            aria-label={view.receiptLabel}
          >
            영수증
          </Button>
        )}
      </div>
    </li>
  );
}
