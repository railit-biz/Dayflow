import { useAuth } from "@/data/auth";
import { useOfferSummary, useUserPlan } from "@/data/plan/useUserPlan";
import { proOffer } from "@/lib/billing/messages";
import { BILLING_UNIT, priceLabel } from "@/lib/payments/pricing";

/** "월 ₩3,900" — 값은 lib/payments/pricing 에서만 읽는다. */
const PRO_PRICE = `${BILLING_UNIT.month} ${priceLabel("month")}`;

/** 사이드바 아래 사용자 줄과 Pro 안내에 필요한 값. */
export function useSidebarAccount() {
  const auth = useAuth();
  const { user, signOut } = auth;
  const plan = useUserPlan();
  const offerSummary = useOfferSummary(auth);
  // 플랜을 확실히 알 때만 안내한다 (로딩·오류 중엔 Pro 사용자에게 잘못 뜰 수 있음).
  const free = !!user && !plan.isLoading && !plan.isError && !plan.isPro;
  return {
    name: user?.displayName || user?.email?.split("@")[0] || "방문자",
    avatarUrl: user?.avatarUrl,
    planLabel: !user
      ? "로그인 필요"
      : plan.isLoading
        ? "플랜 확인 중"
        : plan.isPro
          ? "Pro 플랜"
          : "무료 플랜",
    offer: free ? proOffer(PRO_PRICE, offerSummary) : null,
    onSignOut: user ? () => void signOut() : undefined,
  };
}
