import { PLAN_ACCESS_MESSAGE, type PlanAccess } from "@/data/plan/types";
import type { CheckoutSummary } from "@/lib/billing/messages";

export type UpgradeView =
  /** 결제 조건을 확인해서 요금을 고를 수 있다 */
  | { kind: "offer"; trialAvailable: boolean; kakaopay: boolean }
  /** 아직 고를 수 없거나 이미 Pro 다. retry 는 다시 확인할 대상 */
  | { kind: "status"; title: string; retry: "plan" | "billing" | null; showPlans: boolean };

interface UpgradeInput {
  access: PlanAccess;
  summary: CheckoutSummary | null;
  /** 결제를 아직 열지 않은 환경 */
  closed: boolean;
  billingError: boolean;
}

/** 결제 조건을 알기 전에는 요금 선택과 결제 버튼을 보여 주지 않는다. */
export function upgradeView({ access, summary, closed, billingError }: UpgradeInput): UpgradeView {
  if (access !== "free") {
    return {
      kind: "status",
      title: PLAN_ACCESS_MESSAGE[access],
      retry: access === "error" ? "plan" : billingError ? "billing" : null,
      // 이미 Pro 면 비교표로 더 권하지 않는다.
      showPlans: access !== "pro",
    };
  }
  if (summary && !summary.pending) return { kind: "offer", trialAvailable: summary.trialAvailable, kakaopay: summary.kakaopay ?? false };
  return {
    kind: "status",
    title: closed
      ? "결제 준비 중이에요. 곧 열릴 예정이에요."
      : billingError
        ? "결제 정보를 확인하지 못했어요."
        : summary?.pending
          ? "결제 결과를 확인하고 있어요. 하루 안에 자동으로 반영돼요."
          : "결제 정보를 확인하고 있어요…",
    retry: billingError ? "billing" : null,
    showPlans: true,
  };
}
