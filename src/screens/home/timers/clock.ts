const pad2 = (n: number) => String(n).padStart(2, "0");

/** 초 → "MM:SS" */
export function formatClock(sec: number): string {
  return `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;
}

/** 밀리초 → "MM:SS.cc" */
export function formatStopwatch(ms: number): string {
  return `${formatClock(Math.floor(ms / 1000))}.${pad2(Math.floor((ms % 1000) / 10))}`;
}

export interface Lap {
  no: number;
  /** 바로 앞 기록부터 걸린 시간(ms) */
  split: number;
  /** 시작부터 걸린 시간(ms) */
  total: number;
}

/** 누적 시각 목록을 구간 기록으로 바꾼다. 최근 기록이 먼저 온다. */
export function lapRows(totals: readonly number[]): Lap[] {
  return totals.map((total, i) => ({ no: i + 1, split: total - (totals[i - 1] ?? 0), total })).reverse();
}

/** 남은 밀리초를 화면에 보여 줄 초로. 0 은 실제로 끝났을 때만 나온다. */
export const secondsLeft = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

/**
 * 끝나는 시각까지 초가 바뀔 때마다 onTick, 끝나면 onEnd 를 한 번 부른다.
 * 숨은 탭에서는 브라우저가 타이머를 늦추므로 횟수를 세지 않고 매번 실제 시각과 비교한다.
 * 돌려준 함수를 부르면 멈춘다.
 */
export function runCountdown(
  endsAt: number,
  onTick: (seconds: number) => void,
  onEnd: () => void,
): () => void {
  const page = typeof document === "undefined" ? undefined : document;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    page?.removeEventListener("visibilitychange", check);
  };
  function check() {
    if (stopped) return;
    clearTimeout(timer);
    const left = endsAt - Date.now();
    if (left <= 0) {
      stop();
      onEnd();
      return;
    }
    onTick(secondsLeft(left));
    timer = setTimeout(check, left % 1000 || 1000);
  }
  page?.addEventListener("visibilitychange", check);
  check();
  return stop;
}
