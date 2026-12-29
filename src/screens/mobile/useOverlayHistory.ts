"use client";

import { MOBILE_QUERY } from "@/lib/useMediaQuery";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { OverlayHistory } from "./overlayHistory";

const POP_TIMEOUT_MS = 1000;

/** open 인 동안 뒤로가기가 화면 이동 대신 onBack 을 부른다. onBack 은 닫기를 거절해도 된다. */
export function useOverlayHistory(open: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  const [overlay] = useState(() => new OverlayHistory({
    history: () => window.history,
    // 닫혔는지 바로 알아야 기록을 다시 넣을지 정할 수 있다.
    closeTop: () => flushSync(() => onBackRef.current()),
    defer: (run) => { window.setTimeout(run, 0); },
    startTimeout: (run) => {
      const timer = window.setTimeout(run, POP_TIMEOUT_MS);
      return () => window.clearTimeout(timer);
    },
  }));

  useLayoutEffect(() => {
    onBackRef.current = onBack;
  });
  useLayoutEffect(() => overlay.sync(open), [overlay, open]);
  useEffect(() => {
    const onPop = () => overlay.handlePop();
    window.addEventListener("popstate", onPop);
    overlay.start();
    return () => {
      window.removeEventListener("popstate", onPop);
      // 화면을 돌려 PC 화면으로 바뀐 때만 되돌린다. 로그아웃 등으로 이동하는 중에 되돌리면 그 이동이 취소된다.
      if (!window.matchMedia(MOBILE_QUERY).matches) overlay.stop();
    };
  }, [overlay]);

  return overlay;
}
