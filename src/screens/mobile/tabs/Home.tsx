import { useMemo } from "react";
import { BillingReminders } from "@/components/BillingReminders";
import { useEvents } from "@/data/events";
import { useStickyNotes } from "@/data/sticky-notes";
import { useSubscriptions } from "@/data/subscriptions";
import { useTransactions, recent as selectRecent } from "@/data/transactions";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import { monthProgress } from "@/lib/month-progress";
import { DailyLogCard } from "@/screens/home/DailyLogCard";
import { HomeWidgets } from "@/screens/home/HomeWidgets";
import { PinnedInfoCard } from "@/screens/home/PinnedInfoCard";
import { useGoogleUpcoming } from "@/screens/home/useGoogleUpcoming";
import { upcomingItems } from "@/screens/home/upcomingItems";
import type { MonthBudget } from "@/screens/mobile/shared/budget";
import { showToast } from "@/screens/mobile/shared/Toast";
import type { CalendarEvent, Subscription, Txn, TxnType } from "@/types";
import { BudgetCard } from "./home/BudgetCard";
import { RecentCard } from "./home/RecentCard";
import { StickyLine } from "./home/StickyLine";
import { TasksCard } from "./home/TasksCard";
import { UpcomingCard } from "./home/UpcomingCard";
import { useHomeTasks } from "./home/useHomeTasks";
import { useTaskTarget, type TaskTarget } from "./home/useTaskTarget";
import styles from "./Home.module.css";

const RECENT_MAX = 3;

export interface MobileHomeProps {
  budget: MonthBudget;
  onNavigate: (route: "ledger" | "calendar" | "memo") => void;
  onOpenTxn: (txn: Txn) => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onOpenSub: (sub: Subscription) => void;
  onAddTxn: (type: TxnType) => void;
  /** 검색에서 고른 할 일. 그 자리까지 스크롤한 뒤 onTaskTargetTaken 으로 비운다. */
  taskTarget: TaskTarget | null;
  onTaskTargetTaken: () => void;
}

/** 모바일 홈 — 값을 모아 카드에 내려 준다. 순서와 숨김은 HomeWidgets 가 정한다. */
export const MobileHome = ({
  budget,
  onNavigate,
  onOpenTxn,
  onOpenEvent,
  onOpenSub,
  onAddTxn,
  taskTarget,
  onTaskTargetTaken,
}: MobileHomeProps) => {
  const today = useToday();
  const todayKey = toLocalYmd(today);
  const { data: events } = useEvents();
  const { all: subs } = useSubscriptions();
  const { all: txns, remove: removeTxn } = useTransactions();
  const { data: stickies } = useStickyNotes();
  const google = useGoogleUpcoming(today);
  const tasks = useHomeTasks();
  const foundId = useTaskTarget(taskTarget, onTaskTargetTaken);
  const upcoming = useMemo(() => upcomingItems({
    events: [...events, ...google],
    subs,
    nextPayday: budget.paydayKnown ? budget.nextPayday : null,
    payAmount: budget.lastPayAmount,
    today,
  }), [events, google, subs, budget, today]);
  const recentTxns = useMemo(() => selectRecent(txns, RECENT_MAX), [txns]);

  return (
    <div className={styles.stack}>
      <BillingReminders />
      <HomeWidgets mobile cards={{
        budget: <BudgetCard budget={budget} monthPct={monthProgress(today)} onAddTxn={onAddTxn} />,
        upcoming: (
          <UpcomingCard
            items={upcoming}
            onOpenCalendar={() => onNavigate("calendar")}
            onOpenEvent={onOpenEvent}
            onOpenSub={onOpenSub}
          />
        ),
        recent: (
          <RecentCard
            txns={recentTxns}
            today={todayKey}
            onOpenLedger={() => onNavigate("ledger")}
            onOpenTxn={onOpenTxn}
            onDeleteTxn={(txn) => removeTxn(txn.id).then(() => showToast("거래를 삭제했어요"))}
          />
        ),
        sticky: stickies[0] && (
          <StickyLine note={stickies[0]} total={stickies.length} onOpen={() => onNavigate("memo")} />
        ),
        tasks: <TasksCard {...tasks} foundId={foundId} />,
        log: <DailyLogCard />,
        pinned: <PinnedInfoCard />,
      }} />
    </div>
  );
};
