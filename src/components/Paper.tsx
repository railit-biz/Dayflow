import type { HTMLAttributes } from "react";
import { cx } from "@/components/ui/cx";
import type { StickyColor } from "@/types";
import styles from "./Paper.module.css";

// 종이 책상 모양 — 점 무늬 판(Desk)과 스티커 종이(StickyPaper). 모양만 맡고 크기 조절·저장은 하지 않는다.
// 스티커 안의 글자와 아이콘은 다크에서도 --on-highlight 다. 안에서 --ink 를 쓰지 않는다.

export function Desk({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx(styles.desk, className)} />;
}

export interface StickyPaperProps extends HTMLAttributes<HTMLDivElement> {
  color?: StickyColor;
}

export function StickyPaper({ color = "yellow", className, ...rest }: StickyPaperProps) {
  return <div {...rest} className={cx(styles.sticky, styles[color], className)} />;
}
