import { useMemo } from "react";
import { useAuth } from "@/data/auth";
import { useEvents } from "@/data/events";
import { useOfferSummary } from "@/data/plan/useUserPlan";
import { usePreferences } from "@/data/preferences";
import { useSubscriptions } from "@/data/subscriptions";
import { useTransactions } from "@/data/transactions";
import { useGoogleUpcoming } from "./useGoogleUpcoming";
import { useToday } from "@/hooks/useToday";
import { proOffer } from "@/lib/billing/messages";
import { toLocalYmd } from "@/lib/date";
import { computeHomeBudget } from "@/lib/home-budget";
import { monthProgress } from "@/lib/month-progress";
import { preferredPayday } from "@/lib/payday";
import { BILLING_UNIT, priceLabel } from "@/lib/payments/pricing";
import { miniMonth } from "./miniMonth";
import { recentRows } from "./recentRows";
import { upcomingItems } from "./upcomingItems";

/** PC 홈 카드가 보여 줄 값. 오늘은 여기서 한 번만 읽어 모든 카드가 같은 날짜를 쓴다. */
export function useHomeData() {
  const [prefs] = usePreferences();
  const { all: txns } = useTransactions();
  const { all: subs } = useSubscriptions();
  const { data: events } = useEvents();
  const today = useToday();
  const todayKey = toLocalYmd(today);
  const payday = preferredPayday(prefs);
  const google = useGoogleUpcoming(today);

  const budget = useMemo(() => computeHomeBudget(txns, subs, today, payday), [txns, subs, today, payday]);
  const upcoming = useMemo(() => upcomingItems({
    events: [...events, ...google],
    subs,
    nextPayday: budget.paydayKnown ? budget.nextPayday : null,
    payAmount: budget.lastPayAmount,
    today,
  }), [events, google, subs, budget, today]);
  const recent = useMemo(() => recentRows(txns, todayKey), [txns, todayKey]);
  const month = useMemo(() => miniMonth(events, today), [events, today]);

  return { today, todayKey, budget, monthPct: monthProgress(today), upcoming, recent, month };
}

/** Pro 안내 한 줄. 체험을 쓸 수 있다고 확인됐을 때만 무료 체험을 적는다. */
export function useProOffer(): string {
  return proOffer(`${BILLING_UNIT.month} ${priceLabel("month")}`, useOfferSummary(useAuth()));
}
