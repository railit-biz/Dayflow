import type { Widget } from "@/lib/home-widgets";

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
