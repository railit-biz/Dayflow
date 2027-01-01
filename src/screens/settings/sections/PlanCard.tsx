import { BillingStatus } from "@/components/billing/BillingStatus";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { Badge, Button, Card } from "@/components/ui";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { PLAN_ACCESS_MESSAGE } from "@/data/plan/types";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import { checkoutTerms, openingLabel } from "@/lib/billing/messages";
import type { CheckoutBilling } from "@/lib/payments/types";
import styles from "./PlanCard.module.css";

export interface PlanCardProps {
  plan: PlanCheckout;
  billing: CheckoutBilling;
  onBilling: (billing: CheckoutBilling) => void;
}

/** 현재 플랜과 업그레이드. 플랜이나 결제 정보를 확인하지 못했으면 결제 버튼을 보여 주지 않는다. */
export const PlanCard = ({ plan, billing, onBilling }: PlanCardProps) => {
  const { access, retry, notice, summary } = plan;
  return (
    <Card as="section" aria-label="현재 플랜">
      <h2 className={styles.caption}>현재 플랜</h2>
      {access === "pro" ? (
        <>
          <p className={styles.plan}>Pro 플랜 <Badge tone="highlight">이용 중</Badge></p>
          <p className={styles.sub}>스티커 최대 {STICKY_LIMIT.pro}장</p>
          <BillingStatus {...plan} layout="plain" />
        </>
      ) : access === "free" ? (
        <>
          <p className={styles.plan}>무료 플랜</p>
          {summary?.pending
            ? <BillingStatus {...plan} layout="plain" />
            : summary
              ? <Upgrade plan={plan} billing={billing} onBilling={onBilling} trial={summary.trialAvailable} kakaopay={summary.kakaopay} />
              : <BillingUnknown {...plan} />}
        </>
      ) : (
        <div className={styles.message}>
          <p role={access === "error" ? "alert" : "status"}>{PLAN_ACCESS_MESSAGE[access]}</p>
          {access === "error" && <Button onClick={retry}>다시 확인</Button>}
        </div>
      )}
      {notice && access !== "pro" && !summary?.pending && <p className={styles.notice} role="status">{notice}</p>}
    </Card>
  );
};

const Upgrade = ({ plan: { busy, checkout }, billing, onBilling, trial, kakaopay }: PlanCardProps & { trial: boolean; kakaopay?: boolean }) => {
  const offer = checkoutTerms(billing, trial, kakaopay);
  return (
    <div className={styles.section}>
      <h3 className={styles.title}>Pro로 업그레이드</h3>
      <PlanPicker layout="rows" value={billing} onChange={onBilling} disabled={busy} />
      <div className={styles.checkout}>
        <p>{offer.terms}</p>
        <Button variant="primary" size="lg" onClick={() => checkout(billing)} disabled={busy}>
          {busy ? openingLabel(kakaopay) : offer.button}
        </Button>
      </div>
    </div>
  );
};

const BillingUnknown = ({ closed, billingError, retryBilling }: PlanCheckout) => (
  <div className={`${styles.section} ${styles.message}`}>
    <p role={billingError ? "alert" : "status"}>
      {closed
        ? "결제 준비 중이에요. 곧 열릴 예정이에요."
        : billingError
          ? "결제 정보를 확인하지 못했어요."
          : "결제 정보를 확인하고 있어요…"}
    </p>
    {billingError && <Button onClick={retryBilling}>다시 확인</Button>}
  </div>
);
