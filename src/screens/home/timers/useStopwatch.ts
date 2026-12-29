import { useEffect, useState } from "react";
import { useKeptState } from "./useKeptState";

/** 화면을 고치는 간격. 시간은 실제 시각으로 계산하므로 정확도와는 상관없다. */
const REFRESH_MS = 100;

export interface StopwatchTimer {
  /** 잰 시간(ms) */
  elapsed: number;
  running: boolean;
  /** 기록을 누른 때까지의 누적 시간(ms) */
  laps: readonly number[];
  toggle: () => void;
  lap: () => void;
  reset: () => void;
}

/** @param visible 패널이 보이는지. 가려져 있으면 다시 그리지 않는다. */
export function useStopwatch(visible: boolean): StopwatchTimer {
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

  return {
    elapsed: elapsedAt(now),
    running,
    laps,
    toggle: () => {
      const time = Date.now();
      setSaved(elapsedAt(time));
      setNow(time);
      setStartedAt(running ? null : time);
    },
    lap: () => setLaps([...laps, elapsedAt(Date.now())]),
    reset: () => {
      setSaved(0);
      setLaps([]);
      setStartedAt(null);
    },
  };
}
