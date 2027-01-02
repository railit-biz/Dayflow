import type { ReactNode } from "react";
import { Amount, Badge, Card, Row, RowList, TextLink } from "@/components/ui";
import { GOOGLE_LABEL } from "@/lib/google-calendar/calendar-events";
import type { UpcomingItem } from "@/screens/home/upcomingItems";
import type { CalendarEvent, Subscription } from "@/types";
import styles from "../Home.module.css";

export interface UpcomingCardProps {
  items: readonly UpcomingItem[];
  onOpenCalendar: () => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onOpenSub: (sub: Subscription) => void;
}

export function UpcomingCard({ items, onOpenCalendar, onOpenEvent, onOpenSub }: UpcomingCardProps) {
  return (
    <Card
      as="section"
      padding="sm"
      heading="다가오는 일"
      touchHead
      className={styles.card}
      actions={<TextLink onClick={onOpenCalendar}>캘린더</TextLink>}
    >
      {items.length === 0 ? (
        <p className={styles.empty}>앞으로 2주 동안 예정된 일이 없어요</p>
      ) : (
        <RowList className={styles.rows}>
          {items.map((item) => (
            <li key={item.key}>
              <UpcomingRow item={item} onOpenEvent={onOpenEvent} onOpenSub={onOpenSub} />
            </li>
          ))}
        </RowList>
      )}
    </Card>
  );
}

function UpcomingRow({ item, onOpenEvent, onOpenSub }: { item: UpcomingItem } & Pick<UpcomingCardProps, "onOpenEvent" | "onOpenSub">) {
  const row = (badge: ReactNode, title: string, trailing: ReactNode, action?: { onClick: () => void } | { href: string; target: string; rel: string }) => (
    <Row
      height={48}
      {...action}
      leading={<><span className={styles.when}><span className={item.firstOfDay ? undefined : styles.srOnly}>{item.dayLabel}</span></span>{badge}</>}
      title={<span className={styles.clamp}>{title}</span>}
      trailing={trailing}
    />
  );
  if (item.kind === "event") {
    const { event } = item;
    return row(<Badge>{event.googleUrl ? GOOGLE_LABEL : "일정"}</Badge>, event.title, (!event.allDay && event.startTime) || "종일",
      event.googleUrl ? { href: event.googleUrl, target: "_blank", rel: "noopener noreferrer" } : { onClick: () => onOpenEvent(event) });
  }
  if (item.kind === "sub") {
    const { sub } = item;
    return row(<Badge>결제</Badge>, sub.name, <Amount value={sub.price} className={styles.rowAmount} />, { onClick: () => onOpenSub(sub) });
  }
  return row(<Badge tone="income">입금</Badge>, "월급 (예상)",
    item.amount > 0 && <Amount value={item.amount} type="in" className={styles.rowIncome} />);
}
