import { PlanComparison } from "@/components/billing/PlanComparison";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { checkoutTerms } from "@/lib/billing/messages";
import type { CheckoutBilling } from "@/lib/payments/types";
import { MobileScreenState } from "@/screens/mobile/shared/MobileScreenState";
import type { UpgradeView } from "./upgradeView";
import styles from "./UpgradeContent.module.css";

export interface UpgradeContentProps {
  view: UpgradeView;
  plan: CheckoutBilling;
  onPlanChange: (plan: CheckoutBilling) => void;
  busy: boolean;
}

/** 비교표는 결제 상태를 확인하는 동안에도 보여 준다. 잠긴 기능에서 열었을 때 무엇이 다른지 알 수 있어야 한다. */
export function UpgradeContent({ view, plan, onPlanChange, busy }: UpgradeContentProps) {
  if (view.kind === "status") {
    return (
      <div className={styles.content}>
        {view.showPlans && <PlanComparison layout="compact" />}
        <MobileScreenState compact tone={view.retry ? "error" : "status"} title={view.title} />
      </div>
    );
  }
  return (
    <div className={styles.content}>
      <PlanComparison layout="compact" />
      <PlanPicker value={plan} onChange={onPlanChange} disabled={busy} />
      <p className={styles.terms}>{checkoutTerms(plan, view.trialAvailable, view.kakaopay).terms}</p>
    </div>
  );
}
