"use client";
import Cropper from "react-easy-crop";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import { CropPreview } from "./CropPreview";
import { imageMeta, MAX_ZOOM, MIN_ZOOM, outputSize } from "./cropOptions";
import { CropSettings } from "./CropSettings";
import { ActionBar, FileRow, ToolError, ToolPage } from "./ToolPage";
import { useToolShell } from "./toolShell";
import { useCropEditor } from "./useCropEditor";
import styles from "./CropEditor.module.css";

interface Props {
  file: File;
  onClear: () => void;
}

// 틀과 바깥 막은 사진 위에 얹힌다. 다크에서도 보여야 해서 틀은 늘 흰색이다.
const CROP_STYLE = { cropAreaStyle: { border: "2px solid white", color: "var(--scrim)" } };

export function CropEditor({ file, onClear }: Props) {
  const { compact } = useToolShell();
  const editor = useCropEditor(file);
  const { crop, zoom, rotation, flip, preset, format } = editor;
  const meta = imageMeta(editor.imgSize, !!editor.error, file.size);

  const reset = (
    <Button variant={compact ? "secondary" : "ghost"} size={compact ? "lg" : "md"} onClick={editor.reset}>
      <Icon name="reset" size={16} />초기화
    </Button>
  );
  const another = (
    <Button disabled={editor.exporting} onClick={onClear}>
      <Icon name="image" size={16} />다른 이미지
    </Button>
  );
  const save = (
    <Button variant="primary" size={compact ? "lg" : "md"} onClick={() => void editor.save()} disabled={!editor.canSave}>
      <Icon name="download" size={16} />
      {editor.exporting ? "내보내는 중…" : `${format.label}로 저장`}
    </Button>
  );

  return (
    <ToolPage tool="crop" sub={`${file.name} · ${meta}`} actions={<>{reset}{another}{save}</>}>
      {compact && <FileRow name={file.name} meta={meta} actions={another} />}
      <ToolError message={editor.error} />
      <div className={compact ? styles.stack : styles.workspace}>
        <CropPreview
          size={outputSize(preset, editor.pixels)}
          ratioLabel={preset.label}
          formatLabel={format.label}
          zoom={zoom}
          onZoom={editor.setZoom}
          compact={compact}
        >
          {editor.imageSrc && (
            <Cropper
              image={editor.imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={preset.aspect ?? editor.customAspect}
              onCropChange={editor.setCrop}
              onZoomChange={editor.setZoom}
              onRotationChange={editor.setRotation}
              onCropComplete={editor.onCropComplete}
              objectFit="contain"
              // 극단적 비율 이미지(예: 가로로 긴 배너 + 1:1 프리셋)에서
              // 이미지 밖 영역도 잡을 수 있게 — 짧은 변 전체 활용 가능.
              // 영역 밖은 출력 시 투명으로 처리됨.
              restrictPosition={false}
              // 자동 minZoom 으로 zoom 이 강제 상승하는 동작 방지.
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              style={CROP_STYLE}
              transform={`translate(${crop.x}px, ${crop.y}px) rotate(${rotation}deg) scale(${zoom}) scaleX(${flip ? -1 : 1})`}
            />
          )}
        </CropPreview>
        <CropSettings
          ratioId={editor.ratioId}
          onRatio={editor.setRatioId}
          customAspect={editor.customAspect}
          onCustomAspect={editor.setCustomAspect}
          rotation={rotation}
          onRotation={editor.setRotation}
          flip={flip}
          onFlip={() => editor.setFlip((value) => !value)}
          formatId={editor.formatId}
          onFormat={editor.setFormatId}
          quality={editor.quality}
          onQuality={editor.setQuality}
          compact={compact}
        />
      </div>
      {compact && <ActionBar>{reset}{save}</ActionBar>}
    </ToolPage>
  );
}
