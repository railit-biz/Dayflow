import { Amount, Badge, Card, Row, RowList, TextLink } from "@/components/ui";
import { upcomingDayLabel } from "@/lib/day-label";
import type { CalendarEvent, Subscription } from "@/types";
import type { UpcomingItem } from "./upcomingItems";
import styles from "../Home.module.css";

export interface UpcomingCardProps {
  items: readonly UpcomingItem[];
  /** "YYYY-MM-DD" */
  today: string;
  onOpenCalendar: () => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onOpenSub: (sub: Subscription) => void;
}

export function UpcomingCard({ items, today, onOpenCalendar, onOpenEvent, onOpenSub }: UpcomingCardProps) {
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
              <Row
                height={48}
                onClick={() => (item.kind === "event" ? onOpenEvent(item.event) : onOpenSub(item.sub))}
                leading={
                  <>
                    <span className={styles.when}>{upcomingDayLabel(item.date, today)}</span>
                    <Badge>{item.kind === "event" ? "일정" : "결제"}</Badge>
                  </>
                }
                title={<span className={styles.clamp}>{item.title}</span>}
                trailing={
                  item.kind === "event" ? item.time : <Amount value={item.amount} className={styles.rowAmount} />
                }
              />
            </li>
          ))}
        </RowList>
      )}
    </Card>
  );
}
