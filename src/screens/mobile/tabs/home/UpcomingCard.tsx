import type { ReactNode } from "react";
import { Amount, Badge, Card, Row, RowList, TextLink } from "@/components/ui";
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
  const row = (badge: ReactNode, title: string, trailing: ReactNode, onClick?: () => void) => (
    <Row
      height={48}
      onClick={onClick}
      leading={<><span className={styles.when}><span className={item.firstOfDay ? undefined : styles.srOnly}>{item.dayLabel}</span></span>{badge}</>}
      title={<span className={styles.clamp}>{title}</span>}
      trailing={trailing}
    />
  );
  if (item.kind === "event") {
    const { event } = item;
    return row(<Badge>일정</Badge>, event.title, (!event.allDay && event.startTime) || "종일", () => onOpenEvent(event));
  }
  if (item.kind === "sub") {
    const { sub } = item;
    return row(<Badge>결제</Badge>, sub.name, <Amount value={sub.price} className={styles.rowAmount} />, () => onOpenSub(sub));
  }
  return row(<Badge tone="income">입금</Badge>, "월급 (예상)",
    item.amount > 0 && <Amount value={item.amount} type="in" className={styles.rowIncome} />);
}
