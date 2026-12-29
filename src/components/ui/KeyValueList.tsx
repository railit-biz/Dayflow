import type { ReactNode } from "react";
import { cx } from "./cx";
import styles from "./KeyValueList.module.css";

// 이름–값 줄(<dl>). 거래 상세, 명세서, 합계 풀이처럼 이름은 왼쪽, 값은 오른쪽 끝에 놓는다.

export interface KeyValueItem {
  label: ReactNode;
  value: ReactNode;
  /** 합계처럼 강조할 줄 */
  strong?: boolean;
}

export interface KeyValueListProps {
  items: readonly KeyValueItem[];
  /** 위아래 구분선 */
  divided?: boolean;
  className?: string;
  "aria-label"?: string;
}

export function KeyValueList({ items, divided = false, className, ...rest }: KeyValueListProps) {
  return (
    <dl {...rest} className={cx(styles.list, divided && styles.divided, className)}>
      {items.map((item, index) => (
        <div key={index} className={cx(styles.row, item.strong && styles.strong)}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
