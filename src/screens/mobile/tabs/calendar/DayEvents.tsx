import { Icon } from "@/components/Icon";
import { Button, Card, Dot, Row, RowList } from "@/components/ui";
import type { Status } from "@/data/store";
import { eventColor } from "@/lib/categories";
import { MobileListState } from "@/screens/mobile/shared/MobileScreenState";
import type { CalendarEvent } from "@/types";
import { daySummary, eventDetail } from "./monthEvents";
import styles from "../Calendar.module.css";

export interface DayEventsProps {
  date: string;
  today: string;
  events: readonly CalendarEvent[];
  status: Status;
  onAddEvent: (date: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

/** 고른 날의 일정. 누르면 수정 시트가, 구글 일정은 구글 캘린더가 열린다. */
export function DayEvents({ date, today, events, status, onAddEvent, onEditEvent }: DayEventsProps) {
  const [, month, day] = date.split("-").map(Number);
  return (
    <section aria-labelledby="m-cal-day">
      <div className={styles.dayHead}>
        <h2 id="m-cal-day" className={styles.title}>
          {month}월 {day}일 <small>{daySummary(date, today, events.length)}</small>
        </h2>
        <Button variant="ghost" className={styles.add} onClick={() => onAddEvent(date)}>
          <Icon name="plus" size={16} />
          일정 추가
        </Button>
      </div>

      <Card padding="none" className={styles.events}>
        {events.length === 0 ? (
          <MobileListState
            compact
            status={status}
            loading="일정을 불러오고 있어요…"
            error="일정을 불러오지 못했어요"
            empty={{ title: "일정이 없어요", description: "여유로운 하루를 보내세요." }}
          />
        ) : (
          <RowList aria-labelledby="m-cal-day">
            {events.map((event) => {
              const detail = eventDetail(event);
              const timed = !event.allDay && event.startTime;
              return (
                <li key={event.id}>
                  <Row
                    height={68}
                    {...(event.googleUrl
                      ? { href: event.googleUrl, target: "_blank", rel: "noopener noreferrer", "aria-label": `${event.title} 구글 캘린더에서 열기` }
                      : { onClick: () => onEditEvent(event) })}
                    leading={
                      <>
                        <span className={styles.time}>
                          <b>{timed || "종일"}</b>
                          {timed && event.endTime && <small>~{event.endTime}</small>}
                        </span>
                        <Dot color={eventColor(event)} />
                      </>
                    }
                    title={event.title}
                    sub={detail ? <span className={styles.detail}>{detail}</span> : undefined}
                    trailing={<Icon name={event.googleUrl ? "external" : "chevronRight"} size={16} />}
                  />
                </li>
              );
            })}
          </RowList>
        )}
      </Card>
    </section>
  );
}
