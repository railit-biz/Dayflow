"use client";
import { useState } from "react";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { Button } from "@/components/ui";
import { useAuth } from "@/data/auth";
import { PLAN_ACCESS_MESSAGE } from "@/data/plan/types";
import { usePlanCheckout } from "@/data/plan/useUserPlan";
import { checkoutTerms, openingLabel } from "@/lib/billing/messages";
import type { CheckoutBilling } from "@/lib/payments/types";
import { MobileScreenState } from "@/screens/mobile/shared/MobileScreenState";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import f from "./forms.module.css";
import styles from "./UpgradeSheet.module.css";

export interface UpgradeSheetProps {
  open: boolean;
  onClose: () => void;
}

export function UpgradeSheet({ open, onClose }: UpgradeSheetProps) {
  const [plan, setPlan] = useState<CheckoutBilling>("year");
  const auth = useAuth();
  const { access, retry, busy, notice, checkout, summary, closed, billingError, retryBilling } = usePlanCheckout(auth);
  const close = () => { if (!busy) onClose(); };

  // 결제 조건을 알기 전에는 결제 버튼을 보여 주지 않는다.
  if (access !== "free" || !summary || summary.pending) {
    const failed = access === "error" || billingError;
    const title = access !== "free"
      ? PLAN_ACCESS_MESSAGE[access]
      : closed
        ? "결제 준비 중이에요. 곧 열릴 예정이에요."
        : billingError
          ? "결제 정보를 확인하지 못했어요."
          : summary?.pending
            ? "결제 결과를 확인하고 있어요. 하루 안에 자동으로 반영돼요."
            : "결제 정보를 확인하고 있어요…";
    return (
      <Sheet
        open={open}
        onClose={close}
        title="Dayflow Pro"
        footer={failed ? <Button onClick={access === "error" ? retry : retryBilling}>다시 확인</Button> : undefined}
      >
        <MobileScreenState compact tone={failed ? "error" : "status"} title={title} />
      </Sheet>
    );
  }

  const { button, terms } = checkoutTerms(plan, summary.trialAvailable, summary.kakaopay);
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Dayflow Pro"
      error={notice}
      footer={
        <Button variant="primary" size="lg" className={f.grow} disabled={busy} onClick={() => checkout(plan)}>
          {busy ? openingLabel(summary.kakaopay) : button}
        </Button>
      }
    >
      <PlanPicker value={plan} onChange={setPlan} disabled={busy} />
      <p className={styles.fine}>{terms}</p>
    </Sheet>
  );
}
