import type { PaperId } from "./pdf";

export type Orientation = "portrait" | "landscape";

/** 처음 채워 두는 파일명. 예: document_2026-12-23.pdf */
export function defaultPdfName(today: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `document_${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}.pdf`;
}

/** 저장할 파일명. 비우면 document.pdf, 확장자가 없으면 붙인다. */
export function pdfFileName(input: string): string {
  const name = input.trim() || "document.pdf";
  return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

/** 미리보기 배지. 원본 크기에는 방향이 없다. */
export function paperBadge(paper: PaperId, orient: Orientation): string {
  if (paper === "or") return "원본";
  return `${paper === "lt" ? "Letter" : "A4"} ${orient === "portrait" ? "세로" : "가로"}`;
}

export type PdfStatus = "loading" | "generating" | "empty" | "ready";

export const PDF_STATUS_TEXT: Record<PdfStatus, string> = {
  loading: "불러오는 중…",
  generating: "만드는 중…",
  empty: "이미지를 추가해 주세요",
  ready: "내보내기 준비됐어요",
};

/** 읽지 못해 뺀 파일 안내 */
export const failedMessage = (names: string[]) =>
  names.length === 0 ? null : `${names.join(", ")} — 이미지로 읽지 못해 목록에서 뺐어요.`;

/** from 자리의 항목을 to 자리로 옮긴 새 목록. 옮길 수 없으면 그대로 돌려준다. */
export function moveItem<T>(items: readonly T[], from: number, to: number): readonly T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
