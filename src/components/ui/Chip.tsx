import type { ComponentPropsWithRef, ReactNode } from "react";
import { ActionControl } from "./ActionControl";
import { cx } from "./cx";
import styles from "./Chip.module.css";

// docs/redesign-2026-12.md §4 — Chip
// 선택형 버튼(테두리 없이 옅게 채운 둥근 네모). selected 를 주면 aria-pressed 로 상태를 알린다
// (selected 를 생략하면 aria-pressed 없이 일반 버튼).
// 보기를 나누는 칩(모바일 ChipNav)은 selected 대신 current 를 줘서 aria-current 로 알린다.
// 선택 시 --highlight 바탕 + --on-highlight 굵은 글자.

export type ChipSize = "md" | "sm";

interface ChipOwnProps {
  /** true/false 면 토글 칩(aria-pressed). 생략하면 일반 버튼. */
  selected?: boolean;
  /** 지금 보고 있는 보기. 주면 aria-current="page" 와 선택 모양이 된다. selected 와 함께 쓰지 않는다. */
  current?: boolean;
  /** md 40px(누르는 자리 44px. 기본, 모바일) · sm 36px(PC 밀집 영역) */
  size?: ChipSize;
  className?: string;
  children?: ReactNode;
}

export type ChipProps = ChipOwnProps &
  Omit<ComponentPropsWithRef<"button">, keyof ChipOwnProps | "aria-pressed">;

export function Chip({
  selected,
  current,
  size = "md",
  className,
  children,
  ...rest
}: ChipProps) {
  return (
    <ActionControl
      {...rest}
      aria-pressed={selected}
      aria-current={current ? "page" : rest["aria-current"]}
      className={cx(
        styles.chip,
        styles[size],
        (selected || current) && styles.selected,
        className,
      )}
    >
      {children}
    </ActionControl>
  );
}
