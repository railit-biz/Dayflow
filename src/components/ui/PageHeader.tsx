import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import styles from "./PageHeader.module.css";

// docs/redesign-2026-12.md §4 — PageHeader
// [sub: 제목 위 작은 줄(날짜 등)]
// [h1 제목 --text-xl] [children: 제목 바로 옆(월 이동 등)]      [actions: 오른쪽 버튼들]
// 보조줄 자리는 subPlacement 로 바꾼다. 손글씨 부제 슬롯은 없다.

/** 보조줄 자리 — above: 제목 위(날짜) · inline: 제목과 같은 줄 · below: 제목 아래(설명) */
export type PageHeaderSubPlacement = "above" | "inline" | "below";

interface PageHeaderOwnProps {
  /** 화면 제목. h1 로 렌더된다. */
  title: ReactNode;
  /** 보조줄 (예: "12월 14일 월요일"). --text-sm, --ink-3 */
  sub?: ReactNode;
  /** 보조줄 자리. 기본 above. */
  subPlacement?: PageHeaderSubPlacement;
  /** 오른쪽 액션 슬롯 (Button 등). 좁으면 아래로 줄바꿈된다. */
  actions?: ReactNode;
  /** 제목과 같은 줄, 제목 바로 오른쪽에 놓인다 (예: ‹ 2026년 12월 › 월 이동). */
  children?: ReactNode;
  className?: string;
}

export type PageHeaderProps = PageHeaderOwnProps &
  Omit<HTMLAttributes<HTMLElement>, keyof PageHeaderOwnProps>;

export function PageHeader({
  title,
  sub,
  subPlacement = "above",
  actions,
  children,
  className,
  ...rest
}: PageHeaderProps) {
  const subLine = sub != null && <p className={styles.sub}>{sub}</p>;
  return (
    <header {...rest} className={cx(styles.header, className)}>
      <div className={styles.lead}>
        {subPlacement === "above" && subLine}
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{title}</h1>
          {subPlacement === "inline" && subLine}
          {children}
        </div>
        {subPlacement === "below" && subLine}
      </div>
      {actions != null && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
