"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import { cancelNotice, describeBilling, isKakaopay, openingLabel } from "@/lib/billing/messages";
import styles from "./BillingStatus.module.css";

type BillingStatusProps = Pick<
  PlanCheckout,
  "summary" | "billingError" | "retryBilling" | "busy" | "notice" | "resume" | "changeCard" | "cancel"
> & {
  /** box: 테두리 상자(기본, 모바일 프로필) · plain: 카드 안에서 위 구분선만(PC 설정) */
  layout?: "box" | "plain";
};

/** 결제 예정일·카드 변경·해지. 무료 상태에서 재가입 결제를 확인하는 중에도 쓴다. 설정(PC)과 프로필(모바일)이 함께 쓴다. */
export function BillingStatus({ summary, billingError, retryBilling, busy, notice, resume, changeCard, cancel, layout = "box" }: BillingStatusProps) {
  const box = cx(styles.box, layout === "plain" && styles.plain);
  const [confirming, setConfirming] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!summary) {
    if (!billingError) return null;
    return (
      <div className={box}>
        <p className={styles.line} role="alert">구독 정보를 불러오지 못했어요.</p>
        <div className={styles.actions}><Button size="sm" onClick={retryBilling}>다시 확인</Button></div>
      </div>
    );
  }

  const view = describeBilling(summary);
  const kakaopay = isKakaopay(summary);
  if (!view) return null;

  const confirmCancel = async () => {
    setCanceling(true);
    setError(null);
    const message = await cancel();
    setCanceling(false);
    setConfirming(false);
    setError(message);
  };
  const message = error ?? notice;
  const reserving = view.action === "reserve";

  return (
    <div className={box}>
      <p className={view.tone === "alert" ? `${styles.title} ${styles.alert}` : styles.title}>{view.title}</p>
      {view.lines.map((line) => <p key={line} className={styles.line}>{line}</p>)}

      {(view.action === "cancel" || reserving) && (confirming ? (
        <div className={styles.confirm} role="group" aria-label="구독 해지 확인">
          <p className={styles.line} role="status">{cancelNotice(summary)}</p>
          <div className={styles.actions}>
            <Button size="sm" disabled={canceling} onClick={() => setConfirming(false)}>계속 이용하기</Button>
            <Button size="sm" variant="danger" disabled={canceling} onClick={() => void confirmCancel()}>
              {reserving
                ? canceling ? "예약하는 중…" : "해지 예약하기"
                : canceling ? "해지하는 중…" : "해지하기"}
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          {!reserving && (
            <Button size="sm" disabled={busy} onClick={() => { setError(null); void changeCard(); }}>
              {busy ? openingLabel(kakaopay) : kakaopay ? "결제 수단 변경" : "카드 변경"}
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={() => { setError(null); setConfirming(true); }}>구독 해지</Button>
        </div>
      ))}

      {view.action === "resume" && (
        <>
          <p className={styles.line}>다시 구독하면 {kakaopay ? "카카오페이를" : "카드를"} 새로 등록하고, 남은 기간이 끝나는 날부터 결제돼요.</p>
          <div className={styles.actions}>
            <Button size="sm" disabled={busy} onClick={resume}>{busy ? openingLabel(kakaopay) : "다시 구독하기"}</Button>
          </div>
        </>
      )}

      {message && <p className={`${styles.line} ${styles.alert}`} role="alert">{message}</p>}
    </div>
  );
}
