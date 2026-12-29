"use client";

import { useCallback, useEffect, useRef } from "react";
import { runCountdown, secondsLeft } from "./clock";
import { useKeptState } from "./useKeptState";

export interface Countdown {
  /** 남은 초 */
  remaining: number;
  /** 전체 초 */
  total: number;
  running: boolean;
  /** 끝났고 아직 확인하지 않았다. 다시 시작하거나 초기화하면 풀린다. */
  finished: boolean;
  toggle: () => void;
  /** 멈추고 처음으로. 초를 주면 전체 시간도 바꾼다. */
  reset: (seconds?: number) => void;
  acknowledge: () => void;
}

/**
 * 끝나는 시각을 기준으로 세는 타이머. 탭을 가려도 늦어지지 않는다.
 * 홈을 떠났다 돌아오면 name 으로 이어 재고, 그사이 끝났으면 돌아온 때 끝난 것으로 처리한다.
 * @param onEnd 끝나기로 한 시각(ms)을 받는다. 돌아와서 알게 되면 지금보다 이를 수 있다.
 */
export function useCountdown(name: string, initialSeconds: number, onEnd?: (endedAt: number) => void): Countdown {
  const [total, setTotal] = useKeptState(`${name}.total`, initialSeconds);
  const [remaining, setRemaining] = useKeptState(`${name}.remaining`, initialSeconds);
  const [endsAt, setEndsAt] = useKeptState<number | null>(`${name}.endsAt`, null);
  const [finished, setFinished] = useKeptState(`${name}.finished`, false);
  /** 멈춰 있을 때 남은 밀리초. 멈췄다 이어도 1초 안쪽의 시간이 사라지지 않게 한다. */
  const [pausedMs, setPausedMs] = useKeptState(`${name}.pausedMs`, initialSeconds * 1000);
  const onEndRef = useRef(onEnd);
  useEffect(() => { onEndRef.current = onEnd; }, [onEnd]);

  // 개발 모드는 마운트 효과를 두 번 돌린다. 이미 지난 시각을 두 번 끝내지 않는다.
  const endedAt = useRef<number | null>(null);

  useEffect(() => {
    if (endsAt === null) return undefined;
    return runCountdown(endsAt, setRemaining, () => {
      setPausedMs(0);
      setRemaining(0);
      setEndsAt(null);
      setFinished(true);
      if (endedAt.current === endsAt) return;
      endedAt.current = endsAt;
      onEndRef.current?.(endsAt);
    });
  }, [endsAt, setEndsAt, setFinished, setPausedMs, setRemaining]);

  const toggle = useCallback(() => {
    if (endsAt === null) {
      setFinished(false);
      setEndsAt(Date.now() + (pausedMs || total * 1000));
      return;
    }
    const left = endsAt - Date.now();
    // 이미 끝난 시각이면 곧 도는 확인에서 끝난 것으로 처리한다.
    if (left <= 0) return;
    setPausedMs(left);
    setRemaining(secondsLeft(left));
    setEndsAt(null);
  }, [endsAt, pausedMs, total, setEndsAt, setFinished, setPausedMs, setRemaining]);

  const reset = useCallback((seconds = total) => {
    setPausedMs(seconds * 1000);
    setTotal(seconds);
    setRemaining(seconds);
    setEndsAt(null);
    setFinished(false);
  }, [total, setEndsAt, setFinished, setPausedMs, setRemaining, setTotal]);

  const acknowledge = useCallback(() => setFinished(false), [setFinished]);

  return { remaining, total, running: endsAt !== null, finished, toggle, reset, acknowledge };
}
