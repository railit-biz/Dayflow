import { useId } from "react";
import { Badge, Card } from "@/components/ui";
import styles from "./ComingSoonCard.module.css";

export interface ComingSoonItem {
  label: string;
  sub?: string;
  /** 지금 적용되는 값 ("꺼짐", "매월 1일") */
  value?: string;
}
export interface ComingSoonGroup {
  title?: string;
  items: readonly ComingSoonItem[];
}

/** 아직 없는 기능. 누를 수 없는 목록으로만 보여 주고 섹션 맨 아래에 둔다. */
export function ComingSoonCard({ groups }: { groups: readonly ComingSoonGroup[] }) {
  const id = useId();
  return (
    <Card as="section" className={styles.card} heading={<span className={styles.heading}>준비중인 기능</span>}>
      {groups.map(({ title, items }, index) => (
        <div key={title ?? index} className={styles.group}>
          {title && <h3 id={`${id}-${index}`} className={styles.title}>{title}</h3>}
          <ul className={styles.list} aria-labelledby={title ? `${id}-${index}` : undefined}>
            {items.map(({ label, sub, value }) => (
              <li key={label} className={styles.item}>
                <div className={styles.label}>
                  <span>{label}</span>
                  {sub && <p>{sub}</p>}
                </div>
                <div className={styles.state}>
                  {value && <span>{value}</span>}
                  <Badge tone="soon">준비중</Badge>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Card>
  );
}
