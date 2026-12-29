"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, IconButton } from "@/components/ui";
import { TimerDial } from "./TimerDial";
import { formatStopwatch, lapRows } from "./clock";
import { useKeptState } from "./useKeptState";
import styles from "./timers.module.css";

/** 화면을 고치는 간격. 시간은 실제 시각으로 계산하므로 정확도와는 상관없다. */
const REFRESH_MS = 100;

interface StopwatchProps {
  /** 패널이 보이는지. 가려져 있으면 다시 그리지 않는다. */
  visible: boolean;
}

export function Stopwatch({ visible }: StopwatchProps) {
  /** 멈추기 전까지 잰 시간 */
  const [saved, setSaved] = useKeptState("stopwatch.saved", 0);
  const [startedAt, setStartedAt] = useKeptState<number | null>("stopwatch.startedAt", null);
  const [now, setNow] = useState(0);
  const [laps, setLaps] = useKeptState<number[]>("stopwatch.laps", []);
  const running = startedAt !== null;
  const elapsedAt = (time: number) =>
    saved + (startedAt === null ? 0 : Math.max(0, time - startedAt));

  useEffect(() => {
    if (!running || !visible) return undefined;
    const refresh = () => setNow(Date.now());
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [running, visible]);

  const toggle = () => {
    const time = Date.now();
    setSaved(elapsedAt(time));
    setNow(time);
    setStartedAt(running ? null : time);
  };

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.meta}>랩 {laps.length}개</span>
        {running && <Badge tone="highlight">측정 중</Badge>}
      </div>
      <TimerDial
        compact
        time={formatStopwatch(elapsedAt(now))}
        caption={running ? "측정 중" : "정지"}
      />
      <div className={styles.controls}>
        <Button variant="primary" size="sm" onClick={toggle}>
          <Icon name={running ? "pause" : "play"} size={16} />
          {running ? "정지" : "시작"}
        </Button>
        <Button
          size="sm"
          onClick={() => setLaps([...laps, elapsedAt(Date.now())])}
          disabled={!running}
        >
          기록
        </Button>
        <IconButton
          size="sm"
          aria-label="스톱워치 초기화"
          onClick={() => {
            setSaved(0);
            setLaps([]);
            setStartedAt(null);
          }}
        >
          <Icon name="reset" size={16} />
        </IconButton>
      </div>
      {laps.length > 0 && (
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
              {lapRows(laps).map((lap) => (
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
