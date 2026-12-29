import type { ComponentPropsWithRef, ReactNode } from "react";
import { cx } from "./cx";
import accessibility from "./visuallyHidden.module.css";
import styles from "./Table.module.css";

// 실제 <table>. 줄 높이·머리·구분선·칸 여백만 맡고, <colgroup>/<thead>/<tbody> 는 화면이 적는다.
// - 금액처럼 오른쪽에 맞출 칸: <td data-align="end"> (th 도 같다). 고른 줄: <tr data-selected>
// - 머리 칸은 <th scope="col">, 줄 이름은 <th scope="row">.
// - 좁으면 minWidth 아래로 줄지 않고 표만 가로로 스크롤된다.

interface TableOwnProps {
  /** 표 이름. 화면에는 보이지 않는다(카드 제목이 따로 있다). */
  caption: ReactNode;
  /** 줄 44. 기본 52. */
  compact?: boolean;
  /** 표의 최소 폭(px) */
  minWidth?: number;
  /** 첫 칸과 끝 칸의 바깥 여백. card: 24(padding="none" 카드 안) · none: 0(여백 있는 카드 안) · cell: 다른 칸과 같은 12(기본) */
  edge?: "cell" | "card" | "none";
  /** <table> className */
  className?: string;
  children?: ReactNode;
}

export type TableProps = TableOwnProps & Omit<ComponentPropsWithRef<"table">, keyof TableOwnProps>;

const EDGE_CLASS = { cell: undefined, card: styles.edgeCard, none: styles.edgeNone };

export function Table({ caption, compact = false, minWidth, edge = "cell", className, style, children, ...rest }: TableProps) {
  return (
    <div className={styles.scroll}>
      <table
        {...rest}
        style={{ minWidth, ...style }}
        className={cx(styles.table, compact && styles.compact, EDGE_CLASS[edge], className)}
      >
        <caption className={accessibility.visuallyHidden}>{caption}</caption>
        {children}
      </table>
    </div>
  );
}
