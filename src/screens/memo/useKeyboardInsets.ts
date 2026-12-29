import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { visibleTop } from "@/lib/visible-area";
import { hiddenCaretScroll, keyboardInsets } from "./keyboardInsets";

/**
 * iOS 는 키보드가 떠도 fixed 화면이 줄지 않는다. 키보드에 가린 만큼 안쪽을 줄여
 * 바닥의 서식 줄을 키보드 바로 위로 올리고, 커서가 그 줄에 가리지 않게 한다.
 */
export function useKeyboardInsets() {
  const shell = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState({ top: 0, bottom: 0, covered: 0 });

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const bounds = shell.current?.getBoundingClientRect();
      if (!bounds) return;
      const next = keyboardInsets(bounds, {
        top: visibleTop(viewport, window.scrollY), height: viewport.height, scale: viewport.scale,
      });
      setInsets((prev) => prev.top === next.top && prev.bottom === next.bottom ? prev : next);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
    };
  }, []);

  // 화면이 밀리기만 할 때(covered 그대로)는 위쪽을 읽는 사용자를 커서로 끌고 가지 않는다.
  useEffect(() => {
    const active = document.activeElement;
    const scroller = body.current;
    if (insets.covered === 0 || !scroller || !(active instanceof HTMLElement) || !scroller.contains(active)) return;
    // 바닥 줄 안의 버튼은 이미 키보드 위에 있다.
    if (foot.current?.contains(active)) return;
    // 본문은 화면보다 길 수 있어 칸이 아니라 커서 위치를 기준으로 맞춘다.
    const selection = active.isContentEditable ? window.getSelection() : null;
    const node = selection?.focusNode;
    const line = node instanceof HTMLElement ? node : node?.parentElement;
    const caret = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : null;
    const target = caret?.height ? caret : (line ?? active).getBoundingClientRect();
    scroller.scrollTop += hiddenCaretScroll(
      target.bottom,
      scroller.getBoundingClientRect().bottom,
      foot.current?.offsetHeight ?? 0,
    );
  }, [insets.covered]);

  return { shell, body, foot, insets };
}
