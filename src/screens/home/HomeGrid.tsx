import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Widget } from "@/lib/home-widgets";
import { homeColumns } from "./homeColumns";
import styles from "./HomePage.module.css";

/**
 * PC 홈 배치. 넓은 단과 좁은 단이 따로 쌓이고, 창이 좁으면 CSS 가 단을 풀어 정한 순서대로 한 줄로 쌓는다.
 * 창 폭이나 순서가 바뀌어도 위젯이 다시 만들어지지 않아 적던 글과 포커스가 남는다.
 */
export function HomeGrid({ ids, cards }: { ids: readonly Widget[]; cards: Partial<Record<Widget, ReactNode>> }) {
  return (
    <div className={styles.grid}>
      {homeColumns(ids).map(({ size, items }) => (
        <div key={size} className={cx(styles.column, styles[size])}>
          {items.map(({ id, order }) => (
            <div key={id} className={styles.cell} style={{ order }}>{cards[id]}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
