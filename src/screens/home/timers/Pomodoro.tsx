"use client";

import { Icon } from "@/components/Icon";
import { Badge, Button, Segmented } from "@/components/ui";
import { TimerDial } from "./TimerDial";
import { formatClock } from "./clock";
import { POMODORO_MINUTES, type PomodoroMode, type PomodoroTimer } from "./usePomodoro";
import styles from "./timers.module.css";

export interface PomodoroProps {
  timer: PomodoroTimer;
}

const MODE_OPTIONS = [
  { value: "focus", label: "집중 25분" },
  { value: "break", label: "휴식 5분" },
] as const;

export function Pomodoro({ timer: t }: PomodoroProps) {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <Segmented<PomodoroMode>
          aria-label="포모도로 모드"
          size="sm"
          value={t.mode}
          onChange={t.switchMode}
          options={MODE_OPTIONS}
        />
        <Badge>{t.sessions}회 완료</Badge>
      </div>
      <TimerDial
        progress={t.total ? t.remaining / t.total : 0}
        time={formatClock(t.remaining)}
        caption={t.mode === "focus" ? "집중 시간" : "휴식 시간"}
      />
      <div className={styles.controls}>
        <Button variant="primary" size="sm" onClick={t.toggle}>
          <Icon name={t.running ? "pause" : "play"} size={16} />
          {t.running ? "일시정지" : "시작"}
        </Button>
        <Button size="sm" onClick={() => t.reset()}>
          <Icon name="reset" size={16} />
          초기화
        </Button>
      </div>
      <p className={styles.foot}>오늘 {t.sessions * POMODORO_MINUTES.focus}분 집중했어요</p>
    </div>
  );
}
