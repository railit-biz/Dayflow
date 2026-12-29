import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Widget } from "@/lib/home-widgets";
import { homeCells } from "./homeCells";
import styles from "./HomePage.module.css";

/**
 * PC 홈 배치. 모든 위젯을 한 상자의 바로 아래에 두고 줄은 CSS 로만 나눈다. 창 폭이나 순서가 바뀌어도
 * 위젯이 다시 만들어지지 않아 적던 글과 포커스가 남는다. 줄마다 감싸는 요소를 두지 않는다.
 */
export function HomeGrid({ ids, cards }: { ids: readonly Widget[]; cards: Partial<Record<Widget, ReactNode>> }) {
  return (
    <div className={styles.grid}>
      {homeCells(ids).map(({ id, size }) => (
        <div key={id} className={cx(styles.cell, styles[size])}>{cards[id]}</div>
      ))}
    </div>
  );
}
