"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { runCountdown, secondsLeft } from "./clock";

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

/** 끝나는 시각을 기준으로 세는 타이머. 탭을 가려도 늦어지지 않는다. */
export function useCountdown(initialSeconds: number, onEnd?: () => void): Countdown {
  const [total, setTotal] = useState(initialSeconds);
  const [remaining, setRemaining] = useState(initialSeconds);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  /** 멈춰 있을 때 남은 밀리초. 멈췄다 이어도 1초 안쪽의 시간이 사라지지 않게 한다. */
  const pausedMs = useRef(initialSeconds * 1000);
  const onEndRef = useRef(onEnd);
  useEffect(() => { onEndRef.current = onEnd; }, [onEnd]);

  useEffect(() => {
    if (endsAt === null) return undefined;
    return runCountdown(endsAt, setRemaining, () => {
      pausedMs.current = 0;
      setRemaining(0);
      setEndsAt(null);
      setFinished(true);
      onEndRef.current?.();
    });
  }, [endsAt]);

  const toggle = useCallback(() => {
    if (endsAt === null) {
      setFinished(false);
      setEndsAt(Date.now() + (pausedMs.current || total * 1000));
      return;
    }
    const left = endsAt - Date.now();
    // 이미 끝난 시각이면 곧 도는 확인에서 끝난 것으로 처리한다.
    if (left <= 0) return;
    pausedMs.current = left;
    setRemaining(secondsLeft(left));
    setEndsAt(null);
  }, [endsAt, total]);

  const reset = useCallback((seconds = total) => {
    pausedMs.current = seconds * 1000;
    setTotal(seconds);
    setRemaining(seconds);
    setEndsAt(null);
    setFinished(false);
  }, [total]);

  const acknowledge = useCallback(() => setFinished(false), []);

  return { remaining, total, running: endsAt !== null, finished, toggle, reset, acknowledge };
}
