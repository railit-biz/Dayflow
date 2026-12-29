import type { Area } from "react-easy-crop";
import { fmtSize } from "./image-files";

export interface RatioPreset {
  id: string;
  label: string;
  sub: string;
  /** 자유는 undefined */
  aspect?: number;
  /** SNS 프리셋 — 내보낼 때 이 크기(px)로 맞춘다 */
  size?: { w: number; h: number };
}

export const RATIO_PRESETS: readonly RatioPreset[] = [
  { id: "free", label: "자유", sub: "직접 조절" },
  { id: "1:1", label: "1 : 1", sub: "정사각", aspect: 1 },
  { id: "4:3", label: "4 : 3", sub: "기본", aspect: 4 / 3 },
  { id: "16:9", label: "16 : 9", sub: "와이드", aspect: 16 / 9 },
  { id: "9:16", label: "9 : 16", sub: "스토리", aspect: 9 / 16 },
  { id: "ig", label: "인스타", sub: "1080×1080", aspect: 1, size: { w: 1080, h: 1080 } },
  { id: "yt", label: "유튜브", sub: "1280×720", aspect: 16 / 9, size: { w: 1280, h: 720 } },
  { id: "fb", label: "페북커버", sub: "1640×624", aspect: 1640 / 624, size: { w: 1640, h: 624 } },
];

export type CropFormat = "jpeg" | "png" | "webp";

export const FORMATS: readonly { id: CropFormat; label: string; mime: string; ext: string }[] = [
  { id: "jpeg", label: "JPG", mime: "image/jpeg", ext: "jpg" },
  { id: "png", label: "PNG", mime: "image/png", ext: "png" },
  { id: "webp", label: "WebP", mime: "image/webp", ext: "webp" },
];

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;

/** 확대 버튼 한 번. 10%씩, 범위를 넘지 않게. */
export const stepZoom = (zoom: number, delta: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(zoom + delta).toFixed(2)));

/** 저장할 이미지 크기. SNS 프리셋은 정해진 크기, 나머지는 원본에서 잘라낸 크기. */
export const outputSize = (preset: RatioPreset, pixels: Area | null) =>
  preset.size ?? { w: pixels ? Math.round(pixels.width) : 0, h: pixels ? Math.round(pixels.height) : 0 };

export const croppedName = (name: string, ext: string) => `${name.replace(/\.[^.]+$/, "")}_cropped.${ext}`;

/** 파일 이름 옆의 "3024 × 2268 px · 813.9 KB" */
export function imageMeta(size: { w: number; h: number } | null, failed: boolean, bytes: number): string {
  const pixels = size ? `${size.w} × ${size.h} px` : failed ? "읽기 실패" : "불러오는 중…";
  return `${pixels} · ${fmtSize(bytes)}`;
}
