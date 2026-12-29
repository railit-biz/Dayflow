import type { HTMLAttributes, ReactNode } from "react";
import { ActionControl, type ActionButtonProps, type ActionLinkProps } from "./ActionControl";
import { cx } from "./cx";
import styles from "./RowList.module.css";

// 카드 안의 줄 목록. RowList(<ul>)가 구분선을, Row 가 한 줄의 배치를 맡는다.
//   <Card padding="none"><RowList>
//     <li><Row onClick={open} leading={<Icon name="repeat" />} title="구독 관리" sub="11개 사용 중" trailing={<Icon name="chevronRight" size={16} />} /></li>
//   </RowList></Card>
// - 줄의 좌우 여백(inset)은 Row 가 가진다. 그래서 카드는 padding="none" 이고 구분선은 여백 안쪽에만 그어진다.
//   이미 여백이 있는 카드 안이면 inset="none".
// - 모바일의 밀어서 삭제하는 줄은 <li><SwipeRow …><Row …/></SwipeRow></li>. 동작 버튼은 카드 끝까지 닿는다.
// - Row 안에 버튼이 또 있으면 Row 에 onClick·href 를 주지 않는다(버튼 안의 버튼이 된다).

export type RowHeight = 44 | 48 | 52 | 56 | 60 | 64 | 68;
export type RowInset = "none" | "sm" | "md";

export interface RowListProps {
  children?: ReactNode;
  /** none 0 · sm 16(기본, 모바일) · md 24(PC 카드) */
  inset?: RowInset;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const INSET_CLASS: Record<RowInset, string> = { none: styles.insetNone, sm: styles.insetSm, md: styles.insetMd };

export function RowList({ children, inset = "sm", className, ...rest }: RowListProps) {
  return <ul {...rest} className={cx(styles.list, INSET_CLASS[inset], className)}>{children}</ul>;
}

interface RowOwnProps {
  /** 왼쪽 (아이콘, 날짜, 배지) */
  leading?: ReactNode;
  title: ReactNode;
  /** 제목 아래 보조 글 한 줄 */
  sub?: ReactNode;
  /** 오른쪽 (금액, 화살표, 스위치, 버튼) */
  trailing?: ReactNode;
  /** 최소 높이(px). 기본 52. 글이 길면 늘어난다. */
  height?: RowHeight;
  className?: string;
}

type RowElementProps = Omit<ActionButtonProps, keyof RowOwnProps | "children"> | Omit<ActionLinkProps, keyof RowOwnProps | "children">;
export type RowProps = RowOwnProps & RowElementProps;

/** href 면 링크, onClick 이면 버튼, 둘 다 없으면 div. */
export function Row({ leading, title, sub, trailing, height = 52, className, ...props }: RowProps) {
  const content = (
    <>
      {leading != null && <span className={styles.leading}>{leading}</span>}
      <span className={styles.main}>
        <span className={styles.title}>{title}</span>
        {sub != null && <span className={styles.sub}>{sub}</span>}
      </span>
      {trailing != null && <span className={styles.trailing}>{trailing}</span>}
    </>
  );
  const style = { ...props.style, minHeight: height };
  if (props.href === undefined && props.onClick === undefined) {
    return <div {...(props as HTMLAttributes<HTMLDivElement>)} className={cx(styles.row, className)} style={style}>{content}</div>;
  }
  return (
    <ActionControl {...props} className={cx(styles.row, styles.action, className)} style={style}>
      {content}
    </ActionControl>
  );
}
