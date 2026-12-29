// 체험 영역의 계산. 아무것도 저장하지 않는다.

export type DemoTab = "todo" | "spend" | "memo";

export interface DemoTodo {
  id: number;
  text: string;
  done: boolean;
}

export const DEMO_TODOS: readonly DemoTodo[] = [
  { id: 1, text: "디자인 시안 발송", done: false },
  { id: 2, text: "아침 운동 30분", done: true },
  { id: 3, text: "엄마한테 전화하기", done: false },
];

export const DEMO_MEMO = `오늘의 메모

— 디자인 시스템 v2 회의록
색상 토큰을 3단으로 정리하기로 함
다크 모드는 oklch 기반으로

저녁엔 가까운 빵집 들르기`;

/** 새 할 일을 맨 위에 넣는다. 빈 글이면 그대로 둔다. */
export function addTodo(items: readonly DemoTodo[], text: string): readonly DemoTodo[] {
  const trimmed = text.trim();
  if (!trimmed) return items;
  const id = Math.max(0, ...items.map((item) => item.id)) + 1;
  return [{ id, text: trimmed, done: false }, ...items];
}

export const toggleTodo = (items: readonly DemoTodo[], id: number): readonly DemoTodo[] =>
  items.map((item) => (item.id === id ? { ...item, done: !item.done } : item));

export const removeTodo = (items: readonly DemoTodo[], id: number): readonly DemoTodo[] =>
  items.filter((item) => item.id !== id);

export const memoStats = (text: string) => ({
  chars: text.length,
  words: text.split(/\s+/).filter(Boolean).length,
});
