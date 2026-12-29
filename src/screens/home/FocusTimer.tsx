"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, IconButton, Segmented } from "@/components/ui";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { formatClock } from "@/screens/home/timers/clock";
import { DEFAULT_TIMER_SECONDS, GeneralTimer } from "@/screens/home/timers/GeneralTimer";
import { Pomodoro } from "@/screens/home/timers/Pomodoro";
import { Stopwatch } from "@/screens/home/timers/Stopwatch";
import { useCountdown } from "@/screens/home/timers/useCountdown";
import { POMODORO_MINUTES, usePomodoro } from "@/screens/home/timers/usePomodoro";
import styles from "./FocusTimer.module.css";

type TimerTab = "pomodoro" | "timer" | "stopwatch";

const TABS = [
  { value: "pomodoro", label: "포모도로" },
  { value: "timer", label: "타이머" },
  { value: "stopwatch", label: "스톱워치" },
] as const;

/** 다른 탭을 보는 동안 끝났으면 이 탭의 제목으로 알리고, 돌아오면 되돌린다. */
function useHiddenTabTitle(message: string) {
  useEffect(() => {
    if (!message || !document.hidden) return undefined;
    const previous = document.title;
    const title = `${message} · Dayflow`;
    document.title = title;
    const restore = () => {
      if (document.title === title) document.title = previous;
    };
    document.addEventListener("visibilitychange", restore, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", restore);
      restore();
    };
  }, [message]);
}

/**
 * 팝오버는 버튼 오른쪽 끝에 맞춘다. 그러면 본문 왼쪽 끝을 넘어 사이드바를 덮을 때
 * 오른쪽으로 얼마나 밀지(px).
 */
export function panelShift(buttonRight: number, panelWidth: number, mainLeft: number): number {
  return Math.max(0, Math.ceil(mainLeft - (buttonRight - panelWidth)));
}

/**
 * 홈 상단 줄의 "집중 25:00" 알약 버튼 + 타이머 3종 팝오버.
 * 팝오버를 닫아도 타이머가 계속 돌도록 패널은 늘 마운트해 두고 hidden 으로만 숨긴다.
 * 포모도로와 타이머 상태는 알약과 끝남 안내에 쓰려고 여기서 들고 있다.
 */
export function FocusTimer() {
  const pomodoro = usePomodoro();
  const timer = useCountdown("timer", DEFAULT_TIMER_SECONDS);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TimerTab>("pomodoro");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const closeAndFocus = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);
  useEscapeKey(closeAndFocus, open);

  // 바깥을 누르면 닫는다(포커스는 누른 곳으로 가게 둔다).
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const panelRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const root = rootRef.current;
      const main = root?.closest("main");
      if (!root || !main || !panelRef.current) return;
      const mainLeft = main.getBoundingClientRect().left + parseFloat(getComputedStyle(main).paddingLeft);
      setShift(panelShift(root.getBoundingClientRect().right, panelRef.current.offsetWidth, mainLeft));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);

  const label = pomodoro.mode === "focus" ? "집중" : "휴식";

  const pillText = pomodoro.remaining === 0 ? "끝" : formatClock(pomodoro.remaining);
  const message = [
    pomodoro.finished && (pomodoro.mode === "focus"
      ? `${POMODORO_MINUTES.focus}분 집중이 끝났어요. 잠깐 쉬어 보세요.`
      : `${POMODORO_MINUTES.break}분 휴식이 끝났어요.`),
    timer.finished && `${timer.total / 60}분 타이머가 끝났어요.`,
  ].filter(Boolean).join(" ");
  useHiddenTabTitle(message);

  return (
    <div ref={rootRef} className={styles.root}>
      <Button
        ref={buttonRef}
        className={styles.pill}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        {pomodoro.running ? (
          <span className={styles.liveDot} aria-hidden="true" />
        ) : (
          <Icon name="timer" size={16} />
        )}
        {timer.finished && !pomodoro.running && pomodoro.remaining > 0 ? (
          <span>타이머 끝</span>
        ) : (
          <span>
            {label} <span className={styles.clock}>{pillText}</span>
          </span>
        )}
        {pomodoro.running && <span className={styles.srOnly}>진행 중</span>}
      </Button>

      <div
        ref={panelRef}
        id={panelId}
        style={shift ? { right: -shift } : undefined}
        role="dialog"
        aria-label="집중 타이머"
        className={styles.panel}
        hidden={!open}
      >
        <Segmented<TimerTab>
          aria-label="타이머 종류"
          block
          value={tab}
          onChange={setTab}
          options={TABS}
        />
        <div className={styles.pane} hidden={tab !== "pomodoro"}>
          <Pomodoro timer={pomodoro} />
        </div>
        <div className={styles.pane} hidden={tab !== "timer"}>
          <GeneralTimer timer={timer} />
        </div>
        <div className={styles.pane} hidden={tab !== "stopwatch"}>
          <Stopwatch visible={open && tab === "stopwatch"} />
        </div>
      </div>

      {/* 스크린 리더가 바뀐 글을 읽도록 안내 영역은 늘 마운트해 둔다. 매초 바뀌는 시간은 넣지 않는다. */}
      <div className={message ? styles.notice : styles.srOnly}>
        <p className={styles.noticeText} role="status">{message}</p>
        {message && (
          <IconButton
            size="sm"
            variant="ghost"
            aria-label="타이머 안내 닫기"
            onClick={() => {
              pomodoro.acknowledge();
              timer.acknowledge();
              buttonRef.current?.focus();
            }}
          >
            <Icon name="x" size={16} />
          </IconButton>
        )}
      </div>
    </div>
  );
}
