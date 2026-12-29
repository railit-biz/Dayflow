"use client";
import { useState } from "react";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
import { useAuth } from "@/data/auth";
import { usePlanCheckout } from "@/data/plan/useUserPlan";
import type { CheckoutBilling } from "@/lib/payments/types";
import { AccountView } from "./AccountView";

export const AccountSection = () => {
  const plan = usePlanCheckout(useAuth());
  const [billing, setBilling] = useState<CheckoutBilling>("year");
  return (
    <AccountView plan={plan} billing={billing} onBilling={setBilling}
      history={<PaymentHistory {...plan} heading="h2" layout="card" />} />
  );
};
