"use client";
import { useState } from "react";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import styles from "@/screens/settings/SettingsPage.module.css";
import { useAuth } from "@/data/auth";
import { PLAN_ACCESS_MESSAGE } from "@/data/plan/types";
import { usePlanCheckout } from "@/data/plan/useUserPlan";
import { checkoutTerms, openingLabel } from "@/lib/billing/messages";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import type { CheckoutBilling } from "@/lib/payments/types";
import { BillingStatus } from "@/components/billing/BillingStatus";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { Button } from "@/components/ui";

export const AccountSection = () => {
  const auth = useAuth();
  const [billing, setBilling] = useState<CheckoutBilling>("year");
  const plan = usePlanCheckout(auth);
  const { access, retry, busy, notice, checkout, summary, closed, billingError, retryBilling } = plan;
  const offer = checkoutTerms(billing, summary?.trialAvailable ?? false, summary?.kakaopay);

  return (
    <div className={styles.group}>
      <h3>현재 플랜</h3>

      {access === "pro" ? (
        <>
          <div className={`${styles.planCard} ${styles.pro}`}>
            <div>
              <b className={styles.planName}>Pro 플랜</b>
              <p className={styles.planDesc}>스티커 최대 {STICKY_LIMIT.pro}장</p>
            </div>
            <span className="tag">이용 중</span>
          </div>
          <BillingStatus {...plan} />
        </>
      ) : access === "free" ? (
        <>
          <div className={styles.planCard}>
            <div>
              <b className={styles.planName}>무료 플랜</b>
              <p className={styles.planDesc}>스티커 최대 {STICKY_LIMIT.free}장 · Pro는 {STICKY_LIMIT.pro}장</p>
            </div>
          </div>
          {summary?.pending ? (
            <BillingStatus {...plan} />
          ) : summary ? (
            <div className={styles.upgrade}>
              <PlanPicker value={billing} onChange={setBilling} disabled={busy} />
              <p className={styles.planDesc}>{offer.terms}</p>
              <Button variant="primary" onClick={() => checkout(billing)} disabled={busy}>
                {busy ? openingLabel(summary?.kakaopay) : offer.button}
              </Button>
            </div>
          ) : (
            <div className={styles.planCard}>
              <span className={styles.planDesc} role={billingError ? "alert" : "status"}>
                {closed
                  ? "결제 준비 중이에요. 곧 열릴 예정이에요."
                  : billingError
                    ? "결제 정보를 확인하지 못했어요."
                    : "결제 정보를 확인하고 있어요…"}
              </span>
              {billingError && <Button onClick={retryBilling}>다시 확인</Button>}
            </div>
          )}
        </>
      ) : (
        <div className={styles.planCard}>
          <span className={styles.planDesc} role={access === "error" ? "alert" : "status"}>
            {PLAN_ACCESS_MESSAGE[access]}
          </span>
          {access === "error" && <Button onClick={retry}>다시 확인</Button>}
        </div>
      )}

      {notice && access !== "pro" && !summary?.pending && (
        <div className={styles.status} role="status">
          {notice}
        </div>
      )}
      <PaymentHistory {...plan} />
      <p className={styles.planDesc}>
        <a href={TERMS_PATH} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>이용약관</a>
        {" · "}
        <a href={PRIVACY_PATH} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>개인정보처리방침</a>
      </p>
    </div>
  );
};
