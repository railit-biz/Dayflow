import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { homeLayout, visibleWidgets, widgetNames, type HomeLayout, type Widget } from "@/lib/home-widgets";
import { isWide, placeInColumn, swapSides, toggleInColumns } from "./homeColumns";

/** PC 홈 축소판에서 고치는 배치. 저장하기 전까지의 값과 끌기, 옮긴 뒤 포커스와 알림을 맡는다. */
export function useWidgetBoard(layout: HomeLayout, canShow: (id: Widget) => boolean) {
  const [draft, setDraft] = useState(layout);
  const [dragging, setDragging] = useState<Widget | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string[]>([]);
  const stopDrag = useRef<(() => void) | null>(null);

  const columnOf = (value: HomeLayout, id: Widget) =>
    visibleWidgets(value, canShow).filter((item) => isWide(item) === isWide(id));

  // 누른 버튼이 자리를 옮기거나 사라지므로, 남아 있는 것 가운데 첫 번째에 포커스를 둔다.
  useLayoutEffect(() => {
    const targets = focusNext.current;
    focusNext.current = [];
    for (const target of targets) {
      const button = boardRef.current?.querySelector<HTMLButtonElement>(`[data-act="${target}"]:not(:disabled)`);
      if (button) return button.focus();
    }
  }, [draft]);
  useEffect(() => () => stopDrag.current?.(), []);

  const place = (from: HomeLayout, id: Widget, to: number) => {
    const next = placeInColumn(from, id, to, canShow);
    if (next === from) return from;
    setDraft(next);
    setAnnouncement(`${widgetNames[id]}, ${columnOf(next, id).length}개 중 ${to + 1}번째`);
    return next;
  };

  return {
    draft,
    dragging,
    announcement,
    boardRef,
    move: (id: Widget, offset: 1 | -1) => {
      focusNext.current = [`${id}:${offset}`, `${id}:${-offset}`];
      place(draft, id, columnOf(draft, id).indexOf(id) + offset);
    },
    toggle: (id: Widget) => {
      const hiding = !draft.hidden.includes(id);
      focusNext.current = [hiding ? `${id}:show` : `${id}:hide`];
      setDraft(toggleInColumns(draft, id, canShow));
      setAnnouncement(`${widgetNames[id]} ${hiding ? "숨겼어요" : "다시 보여요"}`);
    },
    swap: () => {
      setDraft(swapSides(draft, canShow));
      setAnnouncement("왼쪽과 오른쪽을 바꿨어요");
    },
    reset: () => {
      setDraft(homeLayout(false));
      setAnnouncement("기본 배치로 되돌렸어요");
    },
    /** 끄는 동안 지나는 자리로 바로 옮긴다. 옮기면 DOM 순서가 바뀌므로 창에서 포인터를 따라간다. */
    startDrag: (id: Widget, pointerId: number) => {
      stopDrag.current?.();
      let current = draft;
      const onMove = (event: PointerEvent) => {
        if (event.pointerId !== pointerId) return;
        const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-widget]");
        const to = columnOf(current, id).indexOf(over?.dataset.widget as Widget);
        if (to >= 0) current = place(current, id, to);
      };
      const stop = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        stopDrag.current = null;
      };
      const onEnd = (event: PointerEvent) => {
        if (event.pointerId !== pointerId) return;
        stop();
        setDragging(null);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
      stopDrag.current = stop;
      setDragging(id);
    },
  };
}
