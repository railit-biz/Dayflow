import { BillingStatus } from "@/components/billing/BillingStatus";
import { Icon } from "@/components/Icon";
import { Card, Row } from "@/components/ui";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { PLAN_ACCESS_MESSAGE } from "@/data/plan/types";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import { proOffer } from "@/lib/billing/messages";
import { pricePerPeriodLabel } from "@/lib/payments/pricing";
import { MobileScreenState } from "@/screens/mobile/shared/MobileScreenState";
import styles from "../Profile.module.css";

export interface PlanSectionProps {
  checkout: PlanCheckout;
  onUpgrade: () => void;
}

/** 플랜 자리 — 확인 중·오류, 구독 상태(결제 수단 변경·해지), 무료일 때 업그레이드 중 하나. */
export function PlanSection({ checkout, onUpgrade }: PlanSectionProps) {
  const { access, retry, summary, billingError } = checkout;

  if (access === "checking" || access === "error") {
    const failed = access === "error";
    return (
      <Card padding="none">
        <MobileScreenState
          compact
          tone={failed ? "error" : "status"}
          title={PLAN_ACCESS_MESSAGE[access]}
          onRetry={failed ? retry : undefined}
          retryLabel="다시 확인"
        />
      </Card>
    );
  }

  // 무료 상태여도 재가입 결제를 확인하는 중이면 업그레이드 대신 확인 상태와 해지를 보여 준다.
  if ((access === "free" && summary?.pending) || (access === "pro" && (summary || billingError))) {
    return <div><BillingStatus {...checkout} /></div>;
  }

  if (access !== "free") return null;
  return (
    <Card padding="none" className={styles.upgrade}>
      <Row
        height={64}
        className={styles.upgradeRow}
        onClick={onUpgrade}
        leading={<span className={styles.upgradeIcon}><Icon name="sparkle" size={20} /></span>}
        title={<b className={styles.upgradeTitle}>Pro로 업그레이드 · 스티커 {STICKY_LIMIT.pro}장</b>}
        sub={<span className={styles.offer}>{proOffer(`${pricePerPeriodLabel("month")}부터`, summary)}</span>}
        trailing={<Icon name="chevronRight" size={16} />}
      />
    </Card>
  );
}
