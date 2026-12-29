import { useId, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Card, Row, RowList } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import styles from "./MenuGroup.module.css";

// 내 메뉴와 프로필이 함께 쓰는 설정 줄. 묶음(MenuGroup) 안에 줄(MenuRow)을 넣는다.

/** 제목 있는 줄 묶음. 제목이 없으면 카드만 그린다. */
export function MenuGroup({ title, children }: { title?: string; children: ReactNode }) {
  const id = useId();
  const card = (
    <Card padding="none" className={styles.card}>
      <RowList aria-labelledby={title ? id : undefined}>{children}</RowList>
    </Card>
  );
  if (!title) return card;
  return (
    <section aria-labelledby={id} className={styles.group}>
      <h2 id={id} className={styles.heading}>{title}</h2>
      {card}
    </section>
  );
}

export interface MenuRowProps {
  icon: string;
  title: ReactNode;
  sub?: ReactNode;
  /** 오른쪽 값이나 조작 부품. 생략하고 누를 수 있는 줄이면 화살표가 붙는다. null 이면 비워 둔다. */
  trailing?: ReactNode;
  /** 되돌릴 수 없는 동작 */
  danger?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  href?: string;
  /** 새 창으로 여는 링크 */
  external?: boolean;
}

export function MenuRow({ icon, title, sub, trailing, danger, onClick, disabled, href, external }: MenuRowProps) {
  const action = href !== undefined
    ? { href, ...(external && { target: "_blank", rel: "noreferrer" }) }
    : onClick && { onClick, disabled };
  return (
    <li>
      <Row
        {...action}
        height={60}
        className={styles.row}
        leading={<span className={cx(styles.icon, danger && styles.danger)}><Icon name={icon} size={20} /></span>}
        title={<span className={cx(styles.title, danger && styles.danger)}>{title}</span>}
        sub={sub != null ? <span className={styles.sub}>{sub}</span> : undefined}
        trailing={trailing === undefined && action ? <Icon name="chevronRight" size={16} /> : trailing}
      />
    </li>
  );
}
