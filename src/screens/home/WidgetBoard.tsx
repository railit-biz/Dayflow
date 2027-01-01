import type { PointerEvent, RefObject } from "react";
import { Icon } from "@/components/Icon";
import { Button, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { visibleWidgets, widgetNames, type HomeLayout, type Widget } from "@/lib/home-widgets";
import { homeColumns, isWide } from "./homeColumns";
import styles from "./WidgetBoard.module.css";

export interface WidgetBoardProps {
  layout: HomeLayout;
  canShow: (id: Widget) => boolean;
  dragging: Widget | null;
  announcement: string;
  boardRef?: RefObject<HTMLDivElement | null>;
  onMove: (id: Widget, offset: 1 | -1) => void;
  onToggle: (id: Widget) => void;
  onSwap: () => void;
  onDragStart: (id: Widget, pointerId: number) => void;
}

/** PC 홈 축소판. 카드가 놓인 자리가 홈에 나올 자리다. */
export function WidgetBoard({
  layout, canShow, dragging, announcement, boardRef, onMove, onToggle, onSwap, onDragStart,
}: WidgetBoardProps) {
  const visible = visibleWidgets(layout, canShow);
  const hidden = layout.order.filter((id) => layout.hidden.includes(id) && canShow(id));
  const shape = homeColumns(visible);
  const wide = { name: "넓은 칸", ids: visible.filter(isWide) };
  const narrow = { name: "좁은 칸", ids: visible.filter((id) => !isWide(id)) };
  const columns = (shape === "narrowFirst" ? [narrow, wide] : [wide, narrow]).filter(({ ids }) => ids.length > 0);

  const grab = (id: Widget) => (event: PointerEvent<HTMLLIElement>) => {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || target.closest("button")) return;
    // 손가락은 손잡이로만 끈다. 나머지 자리는 화면을 넘기는 데 쓴다.
    if (event.pointerType === "touch" && !target.closest("[data-grip]")) return;
    event.preventDefault();
    onDragStart(id, event.pointerId);
  };

  return (
    <div ref={boardRef} className={styles.wrap}>
      {visible.length > 0 && (
        <div className={cx(styles.board, styles[shape])}>
          {columns.map(({ name, ids }) => (
            <ul key={name} aria-label={name} className={styles.column}>
              {ids.map((id, i) => (
                <li key={id} data-widget={id} onPointerDown={grab(id)}
                  className={cx(styles.tile, dragging === id && styles.dragging)}>
                  <span className={styles.name}>
                    <span data-grip className={styles.grip} aria-hidden="true"><Icon name="grip" size={16} /></span>
                    {widgetNames[id]}
                  </span>
                  <span className={styles.actions}>
                    <IconButton size="sm" variant="ghost" data-act={`${id}:-1`} aria-label={`${widgetNames[id]} 위로`}
                      disabled={i === 0} onClick={() => onMove(id, -1)}>
                      <Icon name="arrowUp" size={16} />
                    </IconButton>
                    <IconButton size="sm" variant="ghost" data-act={`${id}:1`} aria-label={`${widgetNames[id]} 아래로`}
                      disabled={i === ids.length - 1} onClick={() => onMove(id, 1)}>
                      <Icon name="arrowDown" size={16} />
                    </IconButton>
                    <IconButton size="sm" variant="ghost" data-act={`${id}:hide`} aria-label={`${widgetNames[id]} 숨기기`}
                      onClick={() => onToggle(id)}>
                      <Icon name="eye" size={16} />
                    </IconButton>
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
      {columns.length === 2 && (
        <Button size="sm" variant="ghost" className={styles.swap} onClick={onSwap}>
          <Icon name="flipHorizontal" size={16} />
          왼쪽·오른쪽 바꾸기
        </Button>
      )}
      {hidden.length > 0 && (
        <div className={styles.hidden}>
          <h3>숨긴 위젯</h3>
          <div className={styles.hiddenList}>
            {hidden.map((id) => (
              <Button key={id} size="sm" data-act={`${id}:show`} aria-label={`${widgetNames[id]} 다시 보이기`}
                onClick={() => onToggle(id)}>
                <Icon name="plus" size={16} />
                {widgetNames[id]}
              </Button>
            ))}
          </div>
        </div>
      )}
      <p className={accessibility.visuallyHidden} aria-live="polite">{announcement}</p>
    </div>
  );
}
