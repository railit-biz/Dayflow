import { useEffect, useRef, useState, type PointerEvent } from "react";

export interface DateRange { from: string; to: string }

const ordered = (a: string, b: string): DateRange => (a < b ? { from: a, to: b } : { from: b, to: a });

/** 마우스로 날짜를 끌어 기간을 고른다. 손가락은 화면을 넘기는 동작이라 받지 않는다. 한 칸만 누르면 평소의 클릭이다. */
export function useDateDrag(onRange: (range: DateRange) => void) {
  const [range, setRange] = useState<DateRange | null>(null);
  const drag = useRef<{ start: string; end: string; listeners: AbortController } | null>(null);

  const stop = () => {
    drag.current?.listeners.abort();
    drag.current = null;
    setRange(null);
  };
  useEffect(() => () => drag.current?.listeners.abort(), []);

  const start = (date: string, event: PointerEvent) => {
    if (event.button !== 0 || event.pointerType !== "mouse") return;
    drag.current?.listeners.abort();
    const listeners = new AbortController();
    drag.current = { start: date, end: date, listeners };
    const { signal } = listeners;
    // 달력 밖에서 놓아도 마지막으로 지난 날짜까지로 본다.
    window.addEventListener("pointerup", () => {
      const done = drag.current;
      stop();
      if (done && done.start !== done.end) onRange(ordered(done.start, done.end));
    }, { signal });
    window.addEventListener("pointercancel", stop, { signal });
    window.addEventListener("blur", stop, { signal });
    window.addEventListener("keydown", (key) => { if (key.key === "Escape") stop(); }, { signal });
  };
  const enter = (date: string) => {
    if (!drag.current) return;
    drag.current.end = date;
    setRange(date === drag.current.start ? null : ordered(drag.current.start, date));
  };

  return { range, start, enter };
}
