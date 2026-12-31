"use client";

import { useId, type ChangeEvent } from "react";
import { Chip, Field } from "@/components/ui";
import type { Mood } from "@/data/daily-log";
import { MOODS } from "@/data/lookups";
import { cx } from "@/components/ui/cx";
import { toLocalYmd } from "@/lib/date";
import { Panel, SaveError, type PaperProps } from "./BoardPanel";
import { useDailyLog } from "./useDailyLog";
import styles from "./StickyNotes.module.css";

const MAX_ONE_LINE = 80;

export type DailyLogCardProps = PaperProps;

/** 오늘의 한 줄 — PC 홈 보드(onBoard)와 모바일 홈이 함께 쓴다. */
export function DailyLogCard(props: DailyLogCardProps) {
  return <DailyLogView {...props} {...useDailyLog()} />;
}

export interface DailyLogViewProps extends PaperProps {
  today: Date;
  mood?: Mood;
  line: string;
  failed: boolean;
  /** 저장하지 못한 이유 */
  reason?: unknown;
  onMood: (mood: Mood) => void;
  onLine: (line: string) => void;
  /** 글 칸을 벗어날 때 */
  onCommit: () => void;
  onRetry: () => void;
}

export function DailyLogView({
  className, onBoard, today, mood, line, failed, reason, onMood, onLine, onCommit, onRetry,
}: DailyLogViewProps) {
  const countId = useId();
  const count = `${line.length} / ${MAX_ONE_LINE}`;
  const input = {
    value: line,
    onChange: (event: ChangeEvent<HTMLTextAreaElement>) => onLine(event.target.value),
    onBlur: onCommit,
    placeholder: "오늘 어땠어요? 한 줄로 남겨 보세요",
    maxLength: MAX_ONE_LINE,
  };
  return (
    <Panel
      onBoard={onBoard}
      className={className}
      heading="오늘의 한 줄"
      actions={
        <time className={styles.count} dateTime={toLocalYmd(today)}>
          {today.getMonth() + 1}월 {today.getDate()}일
        </time>
      }
    >
      <div className={cx(styles.moodPick, onBoard && styles.moodPaper)} role="group" aria-label="오늘 기분">
        {MOODS.map((m) => (
          <Chip
            key={m.value}
            size={onBoard ? "sm" : "md"}
            className={styles.mood}
            selected={mood === m.value}
            onClick={() => onMood(m.value)}
          >
            {m.label}
          </Chip>
        ))}
      </div>
      {onBoard ? (
        // 종이 자체가 입력칸이다. 상자 안에 상자를 또 두지 않는다.
        <>
          <textarea {...input} className={styles.lineText} aria-label="오늘의 한 줄" aria-describedby={countId} rows={3} />
          <div id={countId} className={styles.lineFoot}>{count}</div>
        </>
      ) : (
        <Field label="오늘의 한 줄" hideLabel hint={count} className={styles.lineField}>
          <textarea {...input} rows={2} />
        </Field>
      )}
      {failed && <SaveError reason={reason} onRetry={onRetry} />}
    </Panel>
  );
}
