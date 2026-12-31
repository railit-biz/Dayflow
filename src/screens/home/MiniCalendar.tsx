"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { CalendarEventRow } from "@/components/CalendarEventRow";
import { Button, Card, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { DOW } from "@/lib/date";
import { upcomingDayLabel } from "@/lib/day-label";
import type { EventDraft } from "@/types";
import type { MiniDay, MiniMonth } from "./miniMonth";
import styles from "./MiniCalendar.module.css";

export interface MiniCalendarProps {
  /** miniMonth 결과 */
  month: MiniMonth;
  /** 캘린더 화면으로 이동 */
  onOpen: () => void;
  /** 일정 수정(기존 일정) 또는 추가(`{ date }` 만 담은 초안) 모달 열기 */
  onEditEvent: (draft?: EventDraft) => void;
  /** 처음에 골라 둘 날짜. 평소에는 비워 둔다. */
  initialDate?: string;
}

/** 홈 미니 캘린더 — 날짜를 누르면 그날 일정, 아니면 가까운 일정 2개. */
export function MiniCalendar({ month: view, onOpen, onEditEvent, initialDate }: MiniCalendarProps) {
  const [picked, setPicked] = useState<string | undefined>(initialDate);
  // 자정에 달이 바뀌면 지난달에 고른 날짜는 없던 일로 한다.
  const selected = view.days.find((day) => !day.muted && day.date === picked);
  const events = selected ? view.events.filter((o) => o.date === selected.date) : view.upcoming;

  // 고른 날도 가까운 일정도 없으면 아래 칸을 비워 두지 않고 뺀다.
  const showEvents = selected !== undefined || events.length > 0;

  return (
    <Card
      as="section"
      className={cx(styles.calCard, !showEvents && styles.calOnly)}
      heading={`${view.year}년 ${view.month}월`}
      actions={
        <>
          <span className={styles.count}>일정 {view.events.length}개</span>
          <IconButton size="sm" variant="ghost" aria-label="캘린더 열기" title="캘린더 열기" onClick={onOpen}>
            <Icon name="arrowRight" size={18} />
          </IconButton>
        </>
      }
    >
      <div className={styles.calGrid}>
        {DOW.map((d) => (
          <div key={d} className={styles.dow} aria-hidden="true">{d}</div>
        ))}
        {view.days.map((day) => (
          <DayCell key={day.date} day={day} month={view.month} selected={day === selected}
            onClick={() => setPicked(day === selected ? undefined : day.date)} />
        ))}
      </div>

      {showEvents && (
        <div className={styles.events}>
          {selected && (
            <div className={styles.selHead}>
              <span>{view.month}월 {selected.day}일 일정 {events.length}개</span>
              <div className={styles.selActions}>
                <Button size="sm" variant="ghost" onClick={() => onEditEvent({ date: selected.date })}>
                  <Icon name="plus" size={16} />
                  일정 추가
                </Button>
                <IconButton size="sm" variant="ghost" aria-label="날짜 선택 해제" onClick={() => setPicked(undefined)}>
                  <Icon name="x" size={16} />
                </IconButton>
              </div>
            </div>
          )}
          {events.length === 0 ? (
            <p className={styles.empty}>등록된 일정이 없어요</p>
          ) : (
            <ul className={styles.list}>
              {events.map(({ event, date }, i) => (
                <li key={`${event.id}-${date}`}>
                  <CalendarEventRow
                    event={event}
                    onEdit={onEditEvent}
                    compact
                    upcoming={!selected && i === 0}
                    dateLabel={!selected && date !== view.today ? upcomingDayLabel(date, view.today) : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function DayCell({ day, month, selected, onClick }: { day: MiniDay; month: number; selected: boolean; onClick: () => void }) {
  if (day.muted) {
    return <div className={cx(styles.calDay, styles.muted)} aria-hidden="true">{day.day}</div>;
  }
  return (
    <button
      type="button"
      className={cx(styles.calDay, day.isToday && styles.today, day.hasEvent && styles.has, selected && styles.selected)}
      aria-pressed={selected}
      aria-label={`${month}월 ${day.day}일${day.isToday ? ", 오늘" : ""}${day.hasEvent ? ", 일정 있음" : ""}`}
      onClick={onClick}
    >
      {day.day}
    </button>
  );
}
