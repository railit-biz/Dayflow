import type { Widget } from "@/lib/home-widgets";

/** PC 홈에서 넓은 단에 두는 위젯. 나머지는 좁은 단에 둔다. */
const WIDE: readonly Widget[] = ["budget", "board", "recent"];

export interface HomeColumn {
  size: "wide" | "narrow";
  /** order 는 사용자가 정한 전체 순서. 창이 좁아 한 줄로 쌓을 때 쓴다. */
  items: { id: Widget; order: number }[];
}

/**
 * 보이는 위젯을 넓은 단과 좁은 단으로 나눈다. 단마다 따로 쌓여서 카드가 옆 카드 높이에 맞춰 늘어나지 않는다.
 * 맨 앞 위젯이 있는 단이 왼쪽이다. 위젯은 순서를 바꿔도 단을 옮기지 않아 적던 글이 남는다.
 */
export function homeColumns(visible: readonly Widget[]): HomeColumn[] {
  const wide: HomeColumn = { size: "wide", items: [] };
  const narrow: HomeColumn = { size: "narrow", items: [] };
  visible.forEach((id, order) => (WIDE.includes(id) ? wide : narrow).items.push({ id, order }));
  return [wide, narrow]
    .filter((column) => column.items.length > 0)
    .sort((a, b) => a.items[0].order - b.items[0].order);
}
