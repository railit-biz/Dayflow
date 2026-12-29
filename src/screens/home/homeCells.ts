import type { Widget } from "@/lib/home-widgets";

/** PC 홈에서 넓은 자리를 쓰는 위젯. 나머지는 좁은 자리를 쓴다. */
const WIDE: readonly Widget[] = ["budget", "board", "recent"];

/** wide·narrow: 한 줄을 2:1 로 · half: 반반 · full: 한 줄 전체 */
export type CellSize = "wide" | "narrow" | "half" | "full";
export interface HomeCell {
  id: Widget;
  size: CellSize;
}

/**
 * 보이는 위젯을 순서대로 읽으며 PC 홈의 줄로 묶는다. 넓은 것과 좁은 것이 이웃하면 2:1,
 * 좁은 것 둘이 이웃하면 반반, 짝이 없으면 한 줄을 채운다. 줄 안의 차례도 사용자가 정한 순서다.
 * 창이 좁을 때 한 줄씩 쌓는 일은 CSS(flex-wrap)가 맡아서 요소가 옮겨지지 않는다.
 */
export function homeCells(visible: readonly Widget[]): HomeCell[] {
  const cells: HomeCell[] = [];
  for (let i = 0; i < visible.length; i++) {
    const id = visible[i];
    const next = visible[i + 1];
    const wide = WIDE.includes(id);
    if (next === undefined || (wide && WIDE.includes(next))) {
      cells.push({ id, size: "full" });
      continue;
    }
    const paired = wide !== WIDE.includes(next);
    cells.push({ id, size: paired ? (wide ? "wide" : "narrow") : "half" });
    cells.push({ id: next, size: paired ? (wide ? "narrow" : "wide") : "half" });
    i++;
  }
  return cells;
}
