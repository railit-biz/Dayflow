import { useAuth } from "@/data/auth";
import { useLedgerRules } from "@/data/LedgerProvider";
import type { PlanAccess } from "@/data/plan/types";
import { useOfferSummary, usePlanAccess } from "@/data/plan/useUserPlan";
import { proOffer } from "@/lib/billing/messages";
import { BILLING_UNIT, priceLabel } from "@/lib/payments/pricing";

export type DeepAnalysisView = "pro" | "free" | "hidden";

/** 플랜을 확실히 알 때만 분석이나 안내를 보인다. 데모(unavailable)는 무료와 같다. */
export function deepAnalysisView(pro: boolean, access: PlanAccess): DeepAnalysisView {
  if (pro) return "pro";
  return access === "free" || access === "unavailable" ? "free" : "hidden";
}

export function useDeepAnalysis() {
  const auth = useAuth();
  const { pro } = useLedgerRules();
  const { access } = usePlanAccess(auth);
  const summary = useOfferSummary(auth);
  return {
    view: deepAnalysisView(pro, access),
    offer: proOffer(`${BILLING_UNIT.month} ${priceLabel("month")}`, summary),
  };
}
