import type { StickyNote } from "@/types";

/** 스티커 한 줄 — 굵은 첫 줄과 그 아래 내용. 제목이 없으면 내용의 첫 줄을 제목 자리에 쓴다. */
export function stickyPreview({ title, text }: Pick<StickyNote, "title" | "text">) {
  if (title) return { title, body: text.trim() };
  const [first, ...rest] = text.trim().split("\n");
  return { title: first, body: rest.join(" ").trim() };
}
