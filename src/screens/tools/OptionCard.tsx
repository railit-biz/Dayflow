import type { ComponentPropsWithRef } from "react";
import { Chip } from "@/components/ui";
import styles from "./OptionCard.module.css";

/** 비율 그림. 24칸 안에 긴 변을 18로 맞춘다. 비율이 없으면(자유) 점선 네모. */
function RatioGlyph({ aspect }: { aspect?: number }) {
  const [w, h] = aspect === undefined ? [16, 16] : aspect > 1 ? [18, 18 / aspect] : [18 * aspect, 18];
  return (
    <svg className={styles.glyph} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <rect x={12 - w / 2} y={12 - h / 2} width={w} height={h} rx={1.5} strokeDasharray={aspect === undefined ? "3 3" : undefined} />
    </svg>
  );
}

export interface OptionCardProps extends Omit<ComponentPropsWithRef<"button">, "children"> {
  label: string;
  sub: string;
  aspect?: number;
  selected: boolean;
  /** pair: 이름 아래 설명 · row: 설명이 오른쪽 끝 · tile: 그림 위, 글자 아래(모바일) */
  layout: "pair" | "row" | "tile";
}

/** 비율·용지를 고르는 네모 버튼 */
export function OptionCard({ label, sub, aspect, layout, ...button }: OptionCardProps) {
  return (
    <span className={`${styles.cell} ${styles[layout]}`}>
      <Chip {...button} className={styles.option}>
        <RatioGlyph aspect={aspect} />
        <span className={styles.text}>
          <b>{label}</b>{" "}
          <small>{sub}</small>
        </span>
      </Chip>
    </span>
  );
}
