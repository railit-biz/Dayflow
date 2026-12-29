"use client";

import { Icon } from "@/components/Icon";
import { Button, Chip } from "@/components/ui";
import { TIMER_PRESETS } from "@/data/lookups";
import { TimerDial } from "./TimerDial";
import { formatClock } from "./clock";
import type { Countdown } from "./useCountdown";
import styles from "./timers.module.css";

export const DEFAULT_TIMER_SECONDS = 5 * 60;

export function GeneralTimer({ timer: t }: { timer: Countdown }) {
  return (
    <div className={styles.panel}>
      <div className={styles.presetRow} role="group" aria-label="빠른 설정">
        {TIMER_PRESETS.map((p) => (
          <Chip
            key={p}
            size="sm"
            className={styles.preset}
            selected={t.total === p * 60}
            onClick={() => t.reset(p * 60)}
          >
            {p}분
          </Chip>
        ))}
      </div>
      <TimerDial
        progress={t.total ? t.remaining / t.total : 0}
        time={formatClock(t.remaining)}
        caption={`총 ${Math.floor(t.total / 60)}분`}
      />
      <div className={styles.controls}>
        <Button variant="primary" className={styles.main} onClick={t.toggle}>
          <Icon name={t.running ? "pause" : "play"} size={16} />
          {t.running ? "일시정지" : "시작"}
        </Button>
        <Button onClick={() => t.reset()}>
          <Icon name="reset" size={16} />
          초기화
        </Button>
      </div>
    </div>
  );
}
