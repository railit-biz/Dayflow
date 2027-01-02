import { useId } from "react";
import { Amount, Badge, Button, Card, EmptyState, TextLink } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { GOOGLE_LABEL } from "@/lib/google-calendar/calendar-events";
import type { EventDraft } from "@/types";
import type { UpcomingItem } from "./upcomingItems";
import styles from "./Upcoming.module.css";

export interface UpcomingProps {
  /** upcomingItems 결과 */
  items: readonly UpcomingItem[];
  /** 오늘 "YYYY-MM-DD" — 빈 화면에서 추가할 일정의 날짜 */
  today: string;
  /** 다음 급여일 전까지 나갈 구독료. 0 이면 아래 줄을 그리지 않는다. */
  reserved: number;
  onEditEvent: (draft?: EventDraft) => void;
}

/** 홈 "다가오는 일" */
export function Upcoming({ items, today, reserved, onEditEvent }: UpcomingProps) {
  return (
    <Card
      as="section"
      heading="다가오는 일"
      actions={<TextLink href="/dashboard/calendar">캘린더</TextLink>}
      className={styles.card}
    >
      {items.length === 0 ? (
        <EmptyState
          compact
          className={styles.empty}
          title="앞으로 2주 동안 예정된 일이 없어요"
          description="일정을 추가하면 여기에서 먼저 보여드려요."
          action={
            <Button size="sm" onClick={() => onEditEvent({ date: today })}>
              일정 추가
            </Button>
          }
        />
      ) : (
        <ul className={styles.list}>
          {items.map((item) => <UpcomingRow key={item.key} item={item} today={today} onEditEvent={onEditEvent} />)}
        </ul>
      )}
      {reserved > 0 && (
        <p className={styles.footer}>
          예정 구독료 <b><Amount value={reserved} /></b>
        </p>
      )}
    </Card>
  );
}

function UpcomingRow({ item, today, onEditEvent }: {
  item: UpcomingItem;
  today: string;
  onEditEvent: UpcomingProps["onEditEvent"];
}) {
  const id = useId();
  return (
    <li className={cx(styles.row, !item.firstOfDay && styles.sameDay)}>
      <span className={cx(styles.day, item.date === today && styles.today)}>
        <time id={`${id}-day`} dateTime={item.date} className={item.firstOfDay ? undefined : accessibility.visuallyHidden}>
          {item.dayLabel}
        </time>
      </span>
      {item.kind === "event" && item.event.googleUrl ? (
        <a
          className={cx(styles.body, styles.button)}
          href={item.event.googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.event.title} 구글 캘린더에서 열기`}
          aria-describedby={`${id}-day ${id}-time`}
        >
          <Badge>{GOOGLE_LABEL}</Badge>
          <span className={styles.title}>{item.event.title}</span>
          <span id={`${id}-time`} className={styles.meta}>{item.event.allDay ? "종일" : item.event.startTime}</span>
        </a>
      ) : item.kind === "event" ? (
        <button
          type="button"
          className={cx(styles.body, styles.button)}
          onClick={() => onEditEvent(item.event)}
          aria-label={`${item.event.title} 일정 수정`}
          aria-describedby={`${id}-day ${id}-time`}
        >
          <Badge>일정</Badge>
          <span className={styles.title}>{item.event.title}</span>
          <span id={`${id}-time`} className={styles.meta}>{item.event.allDay ? "종일" : item.event.startTime}</span>
        </button>
      ) : item.kind === "sub" ? (
        <div className={styles.body}>
          <Badge>결제</Badge>
          <span className={styles.title}>{item.sub.name}</span>
          <Amount value={item.sub.price} />
        </div>
      ) : (
        <div className={styles.body}>
          <Badge tone="income">입금</Badge>
          <span className={styles.title}>월급 (예상)</span>
          {item.amount > 0 && <Amount value={item.amount} type="in" />}
        </div>
      )}
    </li>
  );
}
