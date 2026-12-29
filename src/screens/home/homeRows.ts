import type { Widget } from "@/lib/home-widgets";

/** PC 홈에서 넓은 왼쪽 칸(2)에 놓는 위젯. 나머지는 오른쪽 칸(1)에 놓는다. */
const WIDE: readonly Widget[] = ["budget", "board", "recent"];

export type HomeRow =
  | { kind: "split"; left: Widget[]; right: Widget[]; stretch: boolean }
  | { kind: "fill"; ids: Widget[] }
  | { kind: "stack"; ids: Widget[] };

/**
 * 보이는 위젯을 PC 홈의 2:1 줄로 나눈다. 칸마다 사용자가 정한 순서를 따른다.
 * 예산과 다가오는 일이 각 칸의 처음이면 첫 줄에서 높이를 맞춘다.
 * 한쪽 칸에만 위젯이 남으면 빈 칸을 두지 않고 줄을 채운다.
 * 좁은 창(narrow)에서는 칸을 나누지 않고 사용자가 정한 순서 그대로 쌓는다.
 */
export function homeRows(visible: readonly Widget[], narrow = false): HomeRow[] {
  if (narrow) return visible.length ? [{ kind: "stack", ids: [...visible] }] : [];
  const left = visible.filter((id) => WIDE.includes(id));
  const right = visible.filter((id) => !WIDE.includes(id));
  const rows: HomeRow[] = [];
  if (left[0] === "budget" && right[0] === "upcoming") {
    rows.push({ kind: "split", left: left.splice(0, 1), right: right.splice(0, 1), stretch: true });
  }
  if (left.length && right.length) rows.push({ kind: "split", left, right, stretch: false });
  else if (left.length || right.length) rows.push({ kind: "fill", ids: [...left, ...right] });
  return rows;
}
