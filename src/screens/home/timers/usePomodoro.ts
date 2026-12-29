"use client";

import { useCallback, useEffect, useState } from "react";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import { usePreferencesStore } from "@/store/preferences";
import { addSession, readSessions } from "./pomodoroLog";
import { useCountdown, type Countdown } from "./useCountdown";
import { useKeptState } from "./useKeptState";

export type PomodoroMode = "focus" | "break";

export const POMODORO_MINUTES: Record<PomodoroMode, number> = { focus: 25, break: 5 };

/** 포모도로 상태 + 조작. FocusTimer 가 들고 있다가 알약 버튼과 팝오버 패널에 함께 넘긴다. */
export interface PomodoroTimer extends Countdown {
  mode: PomodoroMode;
  /** 오늘 끝낸 집중 횟수 (이 기기에 저장) */
  sessions: number;
  switchMode: (mode: PomodoroMode) => void;
}

export function usePomodoro(): PomodoroTimer {
  const userId = usePreferencesStore((s) => s.userId);
  const ymd = toLocalYmd(useToday());
  const [mode, setMode] = useKeptState<PomodoroMode>("pomodoro.mode", "focus");
  const [sessions, setSessions] = useState(0);
  useEffect(() => setSessions(readSessions(userId, ymd)), [userId, ymd]);

  const countdown = useCountdown("pomodoro", POMODORO_MINUTES.focus * 60, (endedAt) => {
    if (mode !== "focus") return;
    const endedYmd = toLocalYmd(new Date(endedAt));
    const saved = addSession(userId, endedYmd);
    if (endedYmd === ymd) setSessions((count) => saved ?? count + 1);
  });

  const { reset } = countdown;
  const switchMode = useCallback((next: PomodoroMode) => {
    setMode(next);
    reset(POMODORO_MINUTES[next] * 60);
  }, [reset, setMode]);

  return { ...countdown, mode, sessions, switchMode };
}
