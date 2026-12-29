"use client";

import { Icon } from "@/components/Icon";
import { Badge, Button, IconButton } from "@/components/ui";
import { TimerDial } from "./TimerDial";
import { formatStopwatch, lapRows } from "./clock";
import { useStopwatch, type StopwatchTimer } from "./useStopwatch";
import styles from "./timers.module.css";

/** 재는 동안 이 부분만 다시 그리도록 상태를 여기서 든다. */
export function Stopwatch({ visible }: { visible: boolean }) {
  return <StopwatchView timer={useStopwatch(visible)} />;
}

export function StopwatchView({ timer: t }: { timer: StopwatchTimer }) {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.meta}>랩 {t.laps.length}개</span>
        {t.running && <Badge tone="highlight">측정 중</Badge>}
      </div>
      <TimerDial
        compact
        time={formatStopwatch(t.elapsed)}
        caption={t.running ? "측정 중" : "정지"}
      />
      <div className={styles.controls}>
        <Button variant="primary" className={styles.main} onClick={t.toggle}>
          <Icon name={t.running ? "pause" : "play"} size={16} />
          {t.running ? "정지" : "시작"}
        </Button>
        <Button onClick={t.lap} disabled={!t.running}>기록</Button>
        <IconButton aria-label="스톱워치 초기화" title="초기화" onClick={t.reset}>
          <Icon name="reset" size={18} />
        </IconButton>
      </div>
      {t.laps.length > 0 && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 기록이 길어지면 키보드로 스크롤한다.
        <div className={styles.laps} role="region" aria-label="랩 기록" tabIndex={0}>
          <table className={styles.lapTable}>
            <thead>
              <tr>
                <th scope="col">랩</th>
                <th scope="col">구간</th>
                <th scope="col">누적</th>
              </tr>
            </thead>
            <tbody>
              {lapRows(t.laps).map((lap) => (
                <tr key={lap.no}>
                  <td>{lap.no}</td>
                  <td>{formatStopwatch(lap.split)}</td>
                  <td>{formatStopwatch(lap.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
