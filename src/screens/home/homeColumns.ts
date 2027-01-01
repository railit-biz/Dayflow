import { toggleWidget, visibleWidgets, type HomeLayout, type Widget } from "@/lib/home-widgets";

/** PC 홈에서 넓은 단에 두는 위젯. 나머지는 좁은 단에 둔다. */
const WIDE: readonly Widget[] = ["budget", "board", "recent"];

export const isWide = (id: Widget) => WIDE.includes(id);

/** wideFirst·narrowFirst: 두 단(왼쪽이 맨 앞 위젯의 단) · wideOnly·narrowOnly: 한쪽 위젯만 켰을 때 */
export type HomeColumns = "wideFirst" | "narrowFirst" | "wideOnly" | "narrowOnly";

export function homeColumns(visible: readonly Widget[]): HomeColumns {
  if (visible.every(isWide)) return "wideOnly";
  if (!visible.some(isWide)) return "narrowOnly";
  return isWide(visible[0]) ? "wideFirst" : "narrowFirst";
}

type CanShow = (id: Widget) => boolean;

/** 단의 왼쪽·오른쪽을 맞바꾼다. 반대쪽 단의 첫 위젯을 맨 앞으로 보내고 단 안의 순서는 그대로 둔다. */
export function swapSides(layout: HomeLayout, canShow: CanShow): HomeLayout {
  const visible = visibleWidgets(layout, canShow);
  const first = visible.find((id) => isWide(id) !== isWide(visible[0]));
  return first ? { ...layout, order: [first, ...layout.order.filter((id) => id !== first)] } : layout;
}

/** 같은 단 안에서만 옮긴다. 단의 위젯끼리 자리를 나눠 가지므로 왼쪽·오른쪽은 바뀌지 않는다. */
export function placeInColumn(layout: HomeLayout, id: Widget, to: number, canShow: CanShow): HomeLayout {
  const column = visibleWidgets(layout, canShow).filter((item) => isWide(item) === isWide(id));
  const from = column.indexOf(id);
  if (from < 0 || to < 0 || to >= column.length || from === to) return layout;
  const next = column.filter((item) => item !== id);
  next.splice(to, 0, id);
  return { ...layout, order: layout.order.map((item) => (column.includes(item) ? next[column.indexOf(item)] : item)) };
}

/** 켜고 끈다. 맨 앞 위젯을 숨겨도 왼쪽·오른쪽 단이 저절로 뒤바뀌지 않게 한다. */
export function toggleInColumns(layout: HomeLayout, id: Widget, canShow: CanShow): HomeLayout {
  const next = toggleWidget(layout, id);
  const before = homeColumns(visibleWidgets(layout, canShow));
  const after = homeColumns(visibleWidgets(next, canShow));
  const flipped = (before === "wideFirst" && after === "narrowFirst") || (before === "narrowFirst" && after === "wideFirst");
  return flipped ? swapSides(next, canShow) : next;
}
