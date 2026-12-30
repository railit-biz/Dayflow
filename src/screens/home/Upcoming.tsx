"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Amount, Badge, Button, Card, EmptyState } from "@/components/ui";
import { useEvents } from "@/data/events";
import { useSubscriptions } from "@/data/subscriptions";
import type { EventDraft } from "@/types";
import { startOfDay } from "@/lib/home-budget";
import { toLocalYmd as toYmd } from "@/lib/date";
import { groupUpcoming, upcomingItems, type UpcomingItem } from "./upcomingItems";
import styles from "./Upcoming.module.css";

// docs/redesign-2026-12.md §5.2 — 다가오는 일.
// 앞으로 14일의 일정 + 구독 결제일 + 다음 급여일을 날짜순으로 최대 6줄, 날짜별로 묶는다.

export interface UpcomingProps {
  /** 다음 급여일. 급여 기록이 없으면 null (행을 만들지 않는다) */
  nextPayday: Date | null;
  /** 다음 급여 예상 금액 (가장 최근 급여 입금액) */
  payAmount: number;
  reserved: number;
  onEditEvent: (draft?: EventDraft) => void;
  className?: string;
}

export function Upcoming({
  nextPayday,
  payAmount,
  reserved,
  onEditEvent,
  className,
}: UpcomingProps) {
  const { data: events } = useEvents();
  const { all: subs } = useSubscriptions();
  const today = startOfDay(new Date());
  const todayKey = toYmd(today);
  const paydayKey = nextPayday ? toYmd(nextPayday) : "";

  const groups = useMemo(() => {
    const start = new Date(`${todayKey}T00:00:00`);
    const payday = paydayKey ? new Date(`${paydayKey}T00:00:00`) : null;
    return groupUpcoming(upcomingItems({ events, subs, nextPayday: payday, payAmount, today: start }), start);
  }, [events, subs, todayKey, paydayKey, payAmount]);

  return (
    <Card
      as="section"
      heading="다가오는 일"
      actions={
        <Link href="/dashboard/calendar" className={styles.link}>
          캘린더
        </Link>
      }
      className={`${styles.card} ${className ?? ""}`}
    >
      {groups.length === 0 ? (
        <EmptyState
          compact
          title="앞으로 2주 동안 예정된 일이 없어요"
          description="일정을 추가하면 여기에서 먼저 보여드려요."
          action={
            <Button size="sm" onClick={() => onEditEvent({ date: todayKey })}>
              일정 추가
            </Button>
          }
        />
      ) : (
        <div className={styles.groups}>
          {groups.map((g) => (
            <div key={g.key} className={styles.group}>
              <p className={styles.dayLabel}>
                <time dateTime={g.key}>{g.label}</time>
              </p>
              <ul className={styles.list}>
                {g.items.map((it) => (
                  <li key={it.key}>
                    <UpcomingRow item={it} onEditEvent={onEditEvent} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {nextPayday && reserved > 0 && (
        <p className={styles.footer}>
          예정 구독료 <b><Amount value={reserved} /></b>
        </p>
      )}
    </Card>
  );
}

function UpcomingRow({
  item,
  onEditEvent,
}: {
  item: UpcomingItem;
  onEditEvent: (draft?: EventDraft) => void;
}) {
  if (item.kind === "event") {
    const e = item.event;
    const time = e.allDay ? "종일" : (e.startTime ?? "");
    return (
      <button
        type="button"
        className={`${styles.row} ${styles.rowButton}`}
        onClick={() => onEditEvent(e)}
        aria-label={`${e.title} 일정 수정`}
      >
        <Badge className={styles.badge}>일정</Badge>
        <span className={styles.title}>{e.title}</span>
        <span className={styles.meta}>{time}</span>
      </button>
    );
  }
  if (item.kind === "sub") {
    return (
      <div className={styles.row}>
        <Badge className={styles.badge}>결제</Badge>
        <span className={styles.title}>{item.sub.name}</span>
        <Amount value={item.sub.price} className={styles.amount} />
      </div>
    );
  }
  return (
    <div className={styles.row}>
      <Badge tone="income" className={styles.badge}>
        입금
      </Badge>
      <span className={styles.title}>월급 (예상)</span>
      {item.amount > 0 ? (
        <Amount value={item.amount} type="in" className={styles.amount} />
      ) : (
        <span />
      )}
    </div>
  );
}
