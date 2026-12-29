import { useId, type ReactNode, type Ref } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, Row } from "@/components/ui";
import type { ListState } from "@/screens/txns/ledgerForm";
import { proAction } from "./proAction";
import styles from "./panels.module.css";

interface PanelProps {
  title: string;
  /** 제목 오른쪽 개수 배지 */
  count?: string;
  description?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  headingId?: string;
  children?: ReactNode;
}

/** 제목 · 개수 · 설명이 있는 목록 카드. 제목은 추가·삭제 뒤 포커스를 받는다. */
export function Panel({ title, count, description, headingRef, headingId, children }: PanelProps) {
  const autoId = useId();
  const id = headingId ?? autoId;
  return (
    <Card as="section" padding="none" aria-labelledby={id} className={styles.panel}>
      <div className={styles.head}>
        <div className={styles.between}>
          <h2 id={id} ref={headingRef} tabIndex={-1}>{title}</h2>
          {count && <Badge>{count}</Badge>}
        </div>
        {description && <p>{description}</p>}
      </div>
      {children}
    </Card>
  );
}

/** 목록이 비었을 때의 한 줄. 불러오지 못했으면 알림이 대신 알린다. */
export function PanelPlaceholder({ state, loading, empty }: { state: ListState; loading: string; empty: string }) {
  if (state === "loading") return <p role="status" className={styles.placeholder}>{loading}</p>;
  if (state === "empty") return <p className={styles.placeholder}>{empty}</p>;
  return null;
}

/** 카드 끝의 가득 찬 추가 버튼. 누르면 그 자리에 폼이 열린다. */
export function AddButton({ label, buttonRef, busy, onClick }: {
  label: string; buttonRef?: Ref<HTMLButtonElement>; busy: boolean; onClick: () => void;
}) {
  return (
    <div className={styles.add}>
      <Button ref={buttonRef} block disabled={busy} onClick={onClick}><Icon name="plus" size={16} />{label}</Button>
    </div>
  );
}

/** 무료 한도가 찼을 때의 안내. 누르면 Pro 안내로 간다. */
export function LimitRow({ title, children, onUpgrade }: { title: string; children: ReactNode; onUpgrade?: () => void }) {
  return (
    <Row {...proAction(onUpgrade)} height={68} className={styles.limit}
      title={<span className={styles.limitText}><b>{title}</b><span>{children}</span></span>}
      trailing={<Icon name="chevronRight" size={16} />} />
  );
}
