"use client";
import { useEffect, useRef } from "react";
import { Badge, Button, EmptyState } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { describePayment, type PaymentItem } from "@/lib/billing/history";
import type { PaymentHistoryState } from "./usePaymentHistory";
import styles from "./PaymentHistory.module.css";

export interface PaymentHistoryLook {
  /** 놓이는 화면의 제목 단계 */
  heading?: "h2" | "h3";
  /** box: 작은 상자(기본, 모바일 프로필) · card: 다른 카드와 같은 크기(PC 설정) */
  layout?: "box" | "card";
}

export type PaymentHistoryListProps = PaymentHistoryState & PaymentHistoryLook;

export function PaymentHistoryList({
  status, items, hasMore, loadingMore, moreFailed, busy, retry, loadMore, heading: Heading = "h3", layout = "box",
}: PaymentHistoryListProps) {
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

  const showMore = () => {
    focusFrom.current = count;
    loadMore();
  };

  return (
    <section className={cx(styles.box, layout === "card" && styles.card)} aria-label="결제 내역">
      <Heading className={styles.title}>결제 내역</Heading>

      {status === "error" ? (
        <div className={styles.message}>
          <p className={styles.sub} role="alert">결제 내역을 불러오지 못했어요.</p>
          <Button size="sm" className={styles.touch} onClick={retry}>다시 시도</Button>
        </div>
      ) : status === "loading" ? (
        <p className={styles.sub} role="status">결제 내역을 불러오고 있어요…</p>
      ) : !count ? (
        <EmptyState compact title="아직 결제 내역이 없어요" description="결제하면 날짜와 금액, 영수증을 여기에서 볼 수 있어요." />
      ) : (
        <>
          <ul className={styles.list} ref={list}>
            {items.map((item) => <PaymentRow key={item.id} item={item} />)}
          </ul>
          {moreFailed && <p className={styles.sub} role="alert">결제 내역을 더 불러오지 못했어요.</p>}
          {hasMore && (
            <Button size="sm" block className={styles.touch} disabled={busy} onClick={showMore}>
              {loadingMore ? "불러오는 중…" : moreFailed ? "다시 시도" : "더 보기"}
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
