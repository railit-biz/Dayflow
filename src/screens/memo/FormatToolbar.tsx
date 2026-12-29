import { Fragment, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import type { FormatTool } from "./formatTools";
import styles from "./MemoEditor.module.css";

/** 서식 줄. compact(모바일)는 한 줄로 두고, 폭이 모자라면 옆으로 민다. */
export function FormatToolbar({ groups, compact }: { groups: readonly FormatTool[][]; compact: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const element = row.current;
    if (!compact || !element) return;
    const update = () => setMore(element.scrollWidth - element.clientWidth - element.scrollLeft > 1);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [compact]);

  return (
    <div className={styles.toolbar}>
      <div ref={row} className={styles.tools} data-more={more || undefined} role="toolbar" aria-label="서식">
        {groups.map((group, index) => (
          <Fragment key={group[0].key}>
            {index > 0 && <span className={styles.toolGap} aria-hidden="true" />}
            {group.map((tool) => (
              <button
                key={tool.key}
                type="button"
                className={styles.tool}
                title={tool.label}
                aria-label={tool.label}
                aria-pressed={tool.on}
                // 누르는 동안 본문이 포커스를 잃으면 휴대폰 키보드가 내려갔다 다시 올라온다.
                onMouseDown={(event) => event.preventDefault()}
                onClick={tool.run}
              >
                <Icon name={tool.icon} size={compact ? 18 : 16} />
              </button>
            ))}
          </Fragment>
        ))}
      </div>
      {compact && (
        <span className={styles.moreTools} data-more={more || undefined} aria-hidden="true">
          <Icon name="chevronRight" size={16} />
        </span>
      )}
    </div>
  );
}
