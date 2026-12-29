import { useId, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button, Segmented } from "@/components/ui";
import { FORMATS, RATIO_PRESETS, type CropFormat } from "./cropOptions";
import { OptionCard } from "./OptionCard";
import styles from "./CropEditor.module.css";

const FORMAT_OPTIONS = FORMATS.map(({ id, label }) => ({ value: id, label }));

interface SliderProps {
  label: string;
  /** 오른쪽에 보이고 낭독되는 값 */
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

function Slider({ label, text, value, min, max, step = 1, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className={styles.slider}>
      <div>
        <label htmlFor={id}>{label}</label>
        <span aria-hidden="true">{text}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

export interface CropSettingsProps {
  ratioId: string;
  onRatio: (id: string) => void;
  customAspect: number;
  onCustomAspect: (aspect: number) => void;
  rotation: number;
  onRotation: (degrees: number) => void;
  flip: boolean;
  onFlip: () => void;
  formatId: CropFormat;
  onFormat: (id: CropFormat) => void;
  quality: number;
  onQuality: (quality: number) => void;
  compact: boolean;
}

/** 비율·변환·내보내기 설정. 모바일에서는 구역마다 카드가 된다. */
export function CropSettings(props: CropSettingsProps) {
  const { ratioId, customAspect, rotation, flip, formatId, quality, compact } = props;
  const buttonSize = compact ? "md" : "sm";
  return (
    <div className={`${styles.settings} ${compact ? styles.compact : ""}`}>
      <Section title="비율 프리셋">
        <div className={styles.ratios} role="group" aria-label="비율 프리셋">
          {RATIO_PRESETS.map((preset) => (
            <OptionCard
              key={preset.id}
              label={preset.label}
              sub={preset.sub}
              aspect={preset.aspect}
              layout={compact ? "tile" : "pair"}
              selected={ratioId === preset.id}
              onClick={() => props.onRatio(preset.id)}
            />
          ))}
        </div>
        {ratioId === "free" && (
          <Slider label="가로 / 세로" text={customAspect.toFixed(2)} value={customAspect} min={0.25} max={4} step={0.01} onChange={props.onCustomAspect} />
        )}
      </Section>

      <Section title="변환">
        <div className={styles.transforms}>
          <Button size={buttonSize} aria-label="왼쪽으로 90도 회전" onClick={() => props.onRotation((rotation - 90 + 360) % 360)}>
            <Icon name="rotateLeft" size={16} />-90°
          </Button>
          <Button size={buttonSize} aria-label="오른쪽으로 90도 회전" onClick={() => props.onRotation((rotation + 90) % 360)}>
            <Icon name="rotateRight" size={16} />+90°
          </Button>
          <Button size={buttonSize} aria-pressed={flip} onClick={props.onFlip}>
            <Icon name="flipHorizontal" size={16} />좌우반전
          </Button>
        </div>
        <Slider label="회전 각도" text={`${rotation}°`} value={rotation} min={0} max={360} onChange={props.onRotation} />
      </Section>

      <Section title="내보내기">
        <Segmented aria-label="파일 형식" block size={compact ? "lg" : "md"} value={formatId} onChange={props.onFormat} options={FORMAT_OPTIONS} />
        {formatId !== "png" && (
          <Slider label="품질" text={String(quality)} value={quality} min={40} max={100} onChange={props.onQuality} />
        )}
        <p className={styles.tip}>
          <b>팁</b> · 비율에서 인스타나 유튜브를 고르면 그 크기에 맞춰 저장해요.
        </p>
      </Section>
    </div>
  );
}
