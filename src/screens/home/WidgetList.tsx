import type { RefObject } from "react";
import { Icon } from "@/components/Icon";
import { Checkbox, IconButton, Notice } from "@/components/ui";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { widgetNames, type HomeLayout, type Widget } from "@/lib/home-widgets";
import styles from "./WidgetEditor.module.css";

export interface WidgetListProps {
  layout: HomeLayout;
  onToggle: (id: Widget) => void;
  onMove: (id: Widget, offset: 1 | -1) => void;
  /** 고른 것 가운데 화면에 나올 위젯이 하나도 없다 */
  empty: boolean;
  /** 옮긴 자리를 읽어 줄 글 */
  announcement?: string;
  listRef?: RefObject<HTMLUListElement | null>;
}

/** 위젯을 켜고 끄고 순서를 바꾸는 목록. 모바일 홈이 쓴다. PC 는 WidgetBoard. */
export function WidgetList({ layout, onToggle, onMove, empty, announcement, listRef }: WidgetListProps) {
  return (
    <>
      <ul ref={listRef} className={styles.list}>
        {layout.order.map((id, i) => {
          const name = widgetNames[id];
          const shown = !layout.hidden.includes(id);
          return (
            <li key={id} className={styles.item}>
              <Checkbox
                className={styles.check}
                checked={shown}
                onChange={() => onToggle(id)}
                label={<span className={shown ? styles.on : styles.off}>{name}</span>}
              />
              <IconButton data-move={`${id}:-1`} aria-label={`${name} 위로`} title="위로"
                disabled={i === 0} onClick={() => onMove(id, -1)}>
                <Icon name="arrowUp" size={18} />
              </IconButton>
              <IconButton data-move={`${id}:1`} aria-label={`${name} 아래로`} title="아래로"
                disabled={i === layout.order.length - 1} onClick={() => onMove(id, 1)}>
                <Icon name="arrowDown" size={18} />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <p className={accessibility.visuallyHidden} aria-live="polite">{announcement}</p>
      {empty && <NoWidgets />}
    </>
  );
}

/** 고른 것 가운데 화면에 나올 위젯이 없을 때. PC 와 모바일 편집기가 함께 쓴다. */
export const NoWidgets = () => (
  <Notice role="alert" tone="alert" icon={<Icon name="alert" size={18} />}>
    표시할 수 있는 위젯을 하나 이상 선택해 주세요.
  </Notice>
);
