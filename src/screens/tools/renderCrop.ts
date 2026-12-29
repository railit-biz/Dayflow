import type { Area } from "react-easy-crop";

// 고른 영역을 캔버스에 그려 이미지 파일로 만든다. 화면의 미리보기와 같은 회전·반전을 적용한다.

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지 로드 실패"));
    img.src = src;
  });
}

function rotatedBBox(w: number, h: number, deg: number) {
  const r = (deg * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(r) * w) + Math.abs(Math.sin(r) * h),
    height: Math.abs(Math.sin(r) * w) + Math.abs(Math.cos(r) * h),
  };
}

export async function renderCroppedBlob(
  imageSrc: string,
  pixels: Area,
  rotation: number,
  flip: boolean,
  mime: string,
  quality: number,
  /** 주면 잘라낸 영역을 이 크기로 맞춰 그린다 (SNS 프리셋) */
  size?: { w: number; h: number },
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  // 1) 회전/플립 적용한 큰 캔버스에 원본을 먼저 그림
  const bbox = rotatedBBox(image.naturalWidth, image.naturalHeight, rotation);
  const big = document.createElement("canvas");
  big.width = Math.round(bbox.width);
  big.height = Math.round(bbox.height);
  const bctx = big.getContext("2d");
  if (!bctx) throw new Error("canvas context unavailable");
  bctx.translate(big.width / 2, big.height / 2);
  bctx.rotate((rotation * Math.PI) / 180);
  bctx.scale(flip ? -1 : 1, 1);
  bctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  // 2) 크롭 영역만 잘라낸 최종 캔버스
  const out = document.createElement("canvas");
  out.width = size?.w ?? Math.max(1, Math.round(pixels.width));
  out.height = size?.h ?? Math.max(1, Math.round(pixels.height));
  const octx = out.getContext("2d");
  if (!octx) throw new Error("canvas context unavailable");
  octx.imageSmoothingQuality = "high";
  octx.drawImage(
    big,
    Math.round(pixels.x),
    Math.round(pixels.y),
    Math.round(pixels.width),
    Math.round(pixels.height),
    0,
    0,
    out.width,
    out.height,
  );

  return new Promise((resolve, reject) => {
    out.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob 실패"))),
      mime,
      mime === "image/png" ? undefined : quality,
    );
  });
}
