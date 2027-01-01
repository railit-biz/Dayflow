"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { useAuth } from "@/data/auth";
import { usePlanCheckout } from "@/data/plan/useUserPlan";
import { checkoutTerms, openingLabel } from "@/lib/billing/messages";
import type { CheckoutBilling } from "@/lib/payments/types";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { UpgradeContent } from "./upgrade/UpgradeContent";
import { upgradeView } from "./upgrade/upgradeView";
import f from "./forms.module.css";

export interface UpgradeSheetProps {
  open: boolean;
  onClose: () => void;
}

export function UpgradeSheet({ open, onClose }: UpgradeSheetProps) {
  const [plan, setPlan] = useState<CheckoutBilling>("year");
  const { access, retry, busy, notice, checkout, summary, closed, billingError, retryBilling } =
    usePlanCheckout(useAuth());
  const view = upgradeView({ access, summary, closed, billingError });
  const offer = view.kind === "offer";
  const close = () => { if (!busy) onClose(); };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Dayflow Pro"
      error={offer ? notice : undefined}
      footer={offer ? (
        <Button variant="primary" size="lg" className={f.grow} disabled={busy} onClick={() => checkout(plan)}>
          {busy ? openingLabel(view.kakaopay) : checkoutTerms(plan, view.trialAvailable, view.kakaopay).button}
        </Button>
      ) : view.retry && (
        <Button size="lg" className={f.grow} onClick={view.retry === "plan" ? retry : retryBilling}>다시 확인</Button>
      )}
    >
      <UpgradeContent view={view} plan={plan} onPlanChange={setPlan} busy={busy} />
    </Sheet>
  );
}
