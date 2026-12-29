"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Chip } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import styles from "./ChipRow.module.css";

// 가로로 넘기는 칩 한 줄. 화면·시트의 좌우 여백 16 을 넘어 끝까지 스크롤된다.
// - ChipNav: 보기 나누기(거래의 내역·분석·예산…). <nav> 이고 고른 칩은 aria-current="page".
// - ChipFilter: 목록 거르기(메모 폴더, 구독 분류). 고른 칩은 aria-pressed.

export interface ChipOption<T extends string> {
  value: T;
  label: ReactNode;
}

interface ChipChoiceProps<T extends string> {
  /** 줄 이름 — "거래 보기" */
  "aria-label": string;
  options: ReadonlyArray<ChipOption<T>>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export type ChipNavProps<T extends string> = ChipChoiceProps<T>;
export type ChipFilterProps<T extends string> = ChipChoiceProps<T>;

/** 고른 칩이 줄 밖에 있으면 보이는 데까지만 옆으로 민다. 세로 스크롤은 건드리지 않는다. */
function useSelectedInView(value: string) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    row.current
      ?.querySelector('[aria-current="page"], [aria-pressed="true"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [value]);
  return row;
}

export function ChipNav<T extends string>({ options, value, onChange, className, ...rest }: ChipNavProps<T>) {
  const row = useSelectedInView(value);
  return (
    <nav {...rest} className={className}>
      <div ref={row} className={styles.row}>
        {options.map((option) => (
          <Chip key={option.value} current={option.value === value}
            onClick={() => { if (option.value !== value) onChange(option.value); }}>
            {option.label}
          </Chip>
        ))}
      </div>
    </nav>
  );
}

export function ChipFilter<T extends string>({ options, value, onChange, className, ...rest }: ChipFilterProps<T>) {
  const row = useSelectedInView(value);
  return (
    <div {...rest} ref={row} role="group" className={cx(styles.row, className)}>
      {options.map((option) => (
        <Chip key={option.value} selected={option.value === value}
          onClick={() => { if (option.value !== value) onChange(option.value); }}>
          {option.label}
        </Chip>
      ))}
    </div>
  );
}
