import { useLayoutEffect, useRef, useState } from "react";
import { homeLayout, moveWidget, toggleWidget, widgetNames, type HomeLayout, type Widget } from "@/lib/home-widgets";

/** 저장하기 전까지의 위젯 배치. 옮긴 뒤 포커스와 알림도 여기서 정한다. */
export function useWidgetDraft(layout: HomeLayout, mobile: boolean) {
  const [draft, setDraft] = useState(layout);
  const [announcement, setAnnouncement] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  const moved = useRef<{ id: Widget; offset: 1 | -1 } | null>(null);

  // 옮긴 위젯의 같은 버튼에 포커스를 둔다. 끝에 닿아 비활성이 됐으면 반대쪽 버튼으로 간다.
  useLayoutEffect(() => {
    if (!moved.current) return;
    const { id, offset } = moved.current;
    moved.current = null;
    const button = (dir: 1 | -1) =>
      listRef.current?.querySelector<HTMLButtonElement>(`[data-move="${id}:${dir}"]:not(:disabled)`);
    (button(offset) ?? button(offset === 1 ? -1 : 1))?.focus();
  }, [draft]);

  return {
    draft,
    announcement,
    listRef,
    toggle: (id: Widget) => setDraft(toggleWidget(draft, id)),
    move: (id: Widget, offset: 1 | -1) => {
      const next = moveWidget(draft, id, offset);
      moved.current = { id, offset };
      setDraft(next);
      setAnnouncement(`${widgetNames[id]}, ${next.order.length}개 중 ${next.order.indexOf(id) + 1}번째`);
    },
    reset: () => {
      setDraft(homeLayout(mobile));
      setAnnouncement("기본 배치로 되돌렸어요");
    },
  };
}
