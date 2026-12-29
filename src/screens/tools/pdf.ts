import {
  concatTransformationMatrix,
  PDFDocument,
  PageSizes,
  popGraphicsState,
  pushGraphicsState,
} from "pdf-lib";
import { orientationMatrix, readJpegOrientation, swapsSides } from "./jpeg-orientation";

export interface PdfItem {
  id: string;
  file: File;
  url: string;
  w: number;
  h: number;
}

export const PAPERS = [
  { id: "a4", label: "A4", sub: "210 × 297 mm", ratio: "210/297" },
  { id: "lt", label: "Letter", sub: "8.5 × 11 in", ratio: "8.5/11" },
  { id: "or", label: "원본", sub: "이미지 그대로", ratio: "4/3" },
] as const;

export type PaperId = (typeof PAPERS)[number]["id"];

export function pageSizeFor(
  paper: PaperId,
  orient: "portrait" | "landscape",
  it: PdfItem,
): [number, number] {
  if (paper === "or") return [it.w, it.h];
  const [w, h] = paper === "lt" ? PageSizes.Letter : PageSizes.A4;
  return orient === "landscape" ? [h, w] : [w, h];
}

// pdf-lib 가 받는 raw bytes 와 embed 함수를 반환. WebP/HEIC/GIF 등은 JPEG 로 재인코딩.
async function prepareEmbed(
  file: File,
): Promise<{ bytes: ArrayBuffer; embedAs: "jpg" | "png" }> {
  const lowerType = file.type.toLowerCase();
  if (lowerType === "image/jpeg" || lowerType === "image/jpg") {
    return { bytes: await file.arrayBuffer(), embedAs: "jpg" };
  }
  if (lowerType === "image/png") {
    return { bytes: await file.arrayBuffer(), embedAs: "png" };
  }
  // WebP / GIF / HEIC / 기타 — canvas 로 JPEG 재인코딩.
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error(`이미지 디코딩 실패: ${file.name}`));
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas context unavailable");
    // JPEG 에는 투명이 없어 그대로 바꾸면 투명한 부분이 검게 나온다.
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("toBlob 실패"))),
        "image/jpeg",
        0.92,
      ),
    );
    return { bytes: await blob.arrayBuffer(), embedAs: "jpg" };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function buildPdf(
  items: PdfItem[],
  paper: PaperId,
  orient: "portrait" | "landscape",
): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (const it of items) {
    const { bytes, embedAs } = await prepareEmbed(it.file);
    const img = embedAs === "png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    // PDF 는 EXIF 방향을 보지 않는다. 미리보기처럼 서 보이도록 놓을 때 돌리고, 원본 화질은 그대로 둔다.
    const orientation = embedAs === "jpg" ? readJpegOrientation(bytes) : 1;
    const [iw, ih] = swapsSides(orientation) ? [img.height, img.width] : [img.width, img.height];
    const [pw, ph] = pageSizeFor(paper, orient, it);
    const page = doc.addPage([pw, ph]);
    const scale = Math.min(pw / iw, ph / ih);
    const w = iw * scale;
    const h = ih * scale;
    const [a, b, c, d, e, f] = orientationMatrix(orientation, w, h);
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(a, b, c, d, e + (pw - w) / 2, f + (ph - h) / 2),
    );
    page.drawImage(img, { x: 0, y: 0, width: 1, height: 1 });
    page.pushOperators(popGraphicsState());
  }
  const bytes = await doc.save();
  // 정확한 Blob 시그니처를 위해 ArrayBuffer 로 옮긴 사본 사용
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
