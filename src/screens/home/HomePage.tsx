"use client";

import type { ReactNode } from "react";
import { BillingReminders } from "@/components/BillingReminders";
import { Topbar } from "@/components/Shell";
import type { SetPreference } from "@/data/preferences";
import { visibleWidgets, type Widget } from "@/lib/home-widgets";
import type { EventDraft, Tweaks, Txn } from "@/types";
import { BudgetHero, budgetHeadline } from "./BudgetHero";
import { Checklist } from "./Checklist";
import { FocusTimer } from "./FocusTimer";
import { HomeGrid } from "./HomeGrid";
import { MiniCalendar } from "./MiniCalendar";
import { RecentTxns } from "./RecentTxns";
import { DeskBoard } from "./StickyNotes";
import { Upcoming } from "./Upcoming";
import { useHomeData, useProOffer } from "./useHomeData";
import { useHomeLayout } from "./useHomeLayout";
import { WidgetEditor } from "./WidgetEditor";
import styles from "./HomePage.module.css";

export interface HomePageProps {
  tweaks: Tweaks;
  setTweak: SetPreference;
  /** 상단 빠른 기록에서 Enter → 빠른 기록 모달에 text 전달 */
  onQuickEntry: (text: string) => void;
  onSearch: () => void;
  /** 거래 추가 모달 */
  onAddTxn: () => void;
  onEditTxn: (txn: Txn) => void;
  /** 일정 모달 (draft 가 없으면 새 일정) */
  onEditEvent: (draft?: EventDraft) => void;
  /** 캘린더 화면으로 이동 */
  onOpenCalendar: () => void;
}

/** PC 홈. 값은 useHomeData, 배치는 useHomeLayout 에서 받아 카드에 나눠 준다. */
export function HomePage({
  tweaks,
  setTweak,
  onQuickEntry,
  onSearch,
  onAddTxn,
  onEditTxn,
  onEditEvent,
  onOpenCalendar,
}: HomePageProps) {
  const { today, todayKey, budget, monthPct, upcoming, recent, month } = useHomeData();
  const { pro, layout, save } = useHomeLayout(false);
  const offer = useProOffer();

  const cards: Partial<Record<Widget, ReactNode>> = {
    budget: <BudgetHero budget={budget} monthPct={monthPct} onAdd={onAddTxn} />,
    upcoming: <Upcoming items={upcoming} today={todayKey} onEditEvent={onEditEvent}
      reserved={budget.paydayKnown ? budget.reserved : 0} />,
    board: <DeskBoard />,
    tasks: <Checklist />,
    recent: <RecentTxns rows={recent} onEditTxn={onEditTxn} onAdd={onAddTxn} />,
    calendar: tweaks.showCalendar && <MiniCalendar month={month} onOpen={onOpenCalendar} onEditEvent={onEditEvent} />,
  };
  const canShow = (id: Widget) => !!cards[id];

  return (
    <>
      <Topbar
        today={today}
        headline={budgetHeadline(budget)}
        onQuickEntry={onQuickEntry}
        onSearch={onSearch}
        dark={tweaks.dark}
        onToggleDark={() => setTweak("dark", !tweaks.dark)}
        timerSlot={<FocusTimer />}
        widgetSlot={
          <WidgetEditor pro={pro} layout={layout} onSave={save} canShow={canShow}
            calendarOff={!tweaks.showCalendar} offer={offer} />
        }
      />
      <div className={styles.page}>
        <BillingReminders />
        <HomeGrid ids={visibleWidgets(layout, canShow)} cards={cards} />
      </div>
    </>
  );
}
