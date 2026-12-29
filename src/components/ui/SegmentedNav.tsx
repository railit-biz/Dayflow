import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";
import segmented from "./Segmented.module.css";
import styles from "./SegmentedNav.module.css";

// 주소로 나뉘는 탭 한 줄. 모양은 Segmented md 와 같고, 링크라 뒤로가기로 이전 탭에 돌아간다.
// 주소가 바뀌지 않는 전환은 Segmented, 모바일의 칩 한 줄은 ChipNav 를 쓴다.
// 좁으면 줄바꿈하지 않고 가로로 스크롤된다.

export interface SegmentedNavItem {
  href: string;
  label: ReactNode;
  current: boolean;
}

export interface SegmentedNavProps {
  "aria-label": string;
  items: readonly SegmentedNavItem[];
  className?: string;
}

export function SegmentedNav({ items, className, ...rest }: SegmentedNavProps) {
  return (
    <nav {...rest} className={cx(styles.scroll, className)}>
      <div className={cx(segmented.track, segmented.md, styles.track)}>
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            scroll={false}
            aria-current={item.current ? "page" : undefined}
            className={cx(segmented.item, styles.item, item.current && segmented.selected)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
