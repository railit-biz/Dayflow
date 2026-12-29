import { useCallback, useEffect, useState } from "react";
import type { Area, Point } from "react-easy-crop";
import { downloadBlob } from "@/lib/download";
import { croppedName, FORMATS, RATIO_PRESETS, type CropFormat } from "./cropOptions";
import { renderCroppedBlob } from "./renderCrop";

const DEFAULT_ASPECT = 4 / 3;
const CENTER: Point = { x: 0, y: 0 };

/** 이미지 한 장을 자르는 상태와 저장. */
export function useCropEditor(file: File) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState(CENTER);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flip, setFlip] = useState(false);
  const [customAspect, setCustomAspect] = useState(DEFAULT_ASPECT);
  const [ratioId, setRatioId] = useState("free");
  const [formatId, setFormatId] = useState<CropFormat>("jpeg");
  const [quality, setQuality] = useState(92);
  const [pixels, setPixels] = useState<Area | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // file → object URL + 원본 크기 측정
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
      setImageSrc(url);
    };
    img.onerror = () => setError("이미지를 읽지 못했어요. 다른 이미지를 선택해 주세요.");
    img.src = url;
    return () => {
      img.onload = img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // 비율 프리셋 바뀌면 위치/줌 리셋 — 직전 crop 박스를 새 비율에 끼우면
  // 어색한 위치로 튐. 새 비율에 맞춰 가운데에서 다시 시작.
  useEffect(() => {
    setCrop(CENTER);
    setZoom(1);
  }, [ratioId]);

  const preset = RATIO_PRESETS.find((p) => p.id === ratioId) ?? RATIO_PRESETS[0];
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0];

  const onCropComplete = useCallback((_: Area, areaPixels: Area) => {
    setPixels(areaPixels);
  }, []);

  const reset = () => {
    setCrop(CENTER);
    setZoom(1);
    setRotation(0);
    setFlip(false);
    setCustomAspect(DEFAULT_ASPECT);
    setRatioId("free");
  };

  const save = async () => {
    if (!imageSrc || !pixels) return;
    setExporting(true);
    setError(null);
    try {
      const blob = await renderCroppedBlob(imageSrc, pixels, rotation, flip, format.mime, quality / 100, preset.size);
      downloadBlob(blob, croppedName(file.name, format.ext));
    } catch (e) {
      console.error("[CropEditor] export failed", e);
      setError("내보내기에 실패했어요. 다른 형식을 고르거나 다른 이미지로 다시 해 보세요.");
    } finally {
      setExporting(false);
    }
  };

  return {
    imageSrc, imgSize, crop, setCrop, zoom, setZoom, rotation, setRotation, flip, setFlip,
    customAspect, setCustomAspect, ratioId, setRatioId, formatId, setFormatId, quality, setQuality,
    preset, format, pixels, exporting, error, onCropComplete, reset, save,
    canSave: !!pixels && !exporting,
  };
}
