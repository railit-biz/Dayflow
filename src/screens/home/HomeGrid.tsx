"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Widget } from "@/lib/home-widgets";
import { homeColumns, isWide } from "./homeColumns";
import styles from "./HomePage.module.css";

/**
 * PC 홈 배치. 넓은 단과 좁은 단이 따로 쌓인다. 위젯은 단으로 감싸지 않고 정한 순서 그대로 한 상자에 둔다.
 * 그래서 창 폭이나 순서가 바뀌어도 적던 글과 포커스가 남고, 키보드 이동이 정한 순서를 따른다.
 */
export function HomeGrid({ ids, cards }: { ids: readonly Widget[]; cards: Partial<Record<Widget, ReactNode>> }) {
  const grid = useRef<HTMLDivElement>(null);
  const key = ids.join();
  // 1px 줄을 카드 높이만큼 차지하게 해서 단마다 따로 쌓는다. 재기 전에는 줄마다 높이를 맞춘 모습이다.
  useLayoutEffect(() => {
    const root = grid.current;
    if (!root) return;
    const cells = [...root.children] as HTMLElement[];
    const measure = (cell: HTMLElement) =>
      cell.style.setProperty("--rows", String(Math.ceil(cell.getBoundingClientRect().height)));
    cells.forEach(measure);
    root.dataset.packed = "";
    const observer = new ResizeObserver((entries) => entries.forEach((entry) => measure(entry.target as HTMLElement)));
    cells.forEach((cell) => observer.observe(cell));
    return () => observer.disconnect();
  }, [key]);

  return (
    <div ref={grid} className={cx(styles.grid, styles[homeColumns(ids)])}>
      {ids.map((id) => (
        <div key={id} className={cx(styles.cell, isWide(id) ? styles.wide : styles.narrow)}>{cards[id]}</div>
      ))}
    </div>
  );
}
