import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, IconButton } from "@/components/ui";
import { MAX_ZOOM, MIN_ZOOM, stepZoom } from "./cropOptions";
import common from "./ImageTools.module.css";
import styles from "./CropEditor.module.css";

export interface CropPreviewProps {
  size: { w: number; h: number };
  ratioLabel: string;
  formatLabel: string;
  zoom: number;
  onZoom: (zoom: number) => void;
  compact: boolean;
  /** 자르기 판(react-easy-crop). 이미지를 읽기 전에는 비어 있다. */
  children?: ReactNode;
}

export function CropPreview({ size, ratioLabel, formatLabel, zoom, onZoom, compact, children }: CropPreviewProps) {
  const percent = `${Math.round(zoom * 100)}%`;
  const buttonSize = compact ? "md" : "sm";
  return (
    <Card as="section" aria-label="미리보기" padding="none" className={`${styles.preview} ${compact ? styles.compact : ""}`}>
      <div className={styles.output}>
        <p>
          <b>출력 {size.w} × {size.h}</b>
          <Badge>{ratioLabel.replace(/\s/g, "")}</Badge>
          <Badge>{formatLabel}</Badge>
        </p>
        <span className={styles.guide}>
          드래그로 이동 · <span className={common.mouseOnly}>스크롤로 줌</span>
          <span className={common.touchOnly}>두 손가락으로 줌</span>
        </span>
      </div>
      <div className={styles.stage}>{children}</div>
      <div className={styles.zoom}>
        <IconButton size={buttonSize} variant="ghost" aria-label="축소" onClick={() => onZoom(stepZoom(zoom, -0.1))}>
          <Icon name="minus" size={16} />
        </IconButton>
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step="0.01"
          aria-label="확대 배율"
          aria-valuetext={percent}
          value={zoom}
          onChange={(event) => onZoom(event.target.valueAsNumber)}
        />
        <IconButton size={buttonSize} variant="ghost" aria-label="확대" onClick={() => onZoom(stepZoom(zoom, 0.1))}>
          <Icon name="plus" size={16} />
        </IconButton>
        <span className={styles.percent}>{percent}</span>
        <Button size={buttonSize} variant="ghost" onClick={() => onZoom(1)}>맞춤</Button>
      </div>
    </Card>
  );
}
