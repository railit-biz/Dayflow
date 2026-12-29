import { useId, type ReactNode, type Ref } from "react";
import { Badge, Card, TextLink } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { ListState } from "../ledgerForm";
import { PRO_HREF } from "../txnTabs";
import styles from "./tabs.module.css";

/** "3 / 3개". Pro 는 한도가 없어 개수만 적는다. */
export const countLabel = (count: number, limit: number | null, unit = "개") =>
  limit === null ? `${count}${unit}` : `${count} / ${limit}${unit}`;

interface ManageCardProps {
  title: string;
  /** 제목 오른쪽 개수 배지 */
  count?: string;
  description?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  headingId?: string;
  /** 바로 아래에 표나 촘촘한 목록이 이어지면 머리 아래를 좁힌다. */
  tight?: boolean;
  children?: ReactNode;
}

/** 제목 · 개수 · 설명이 있는 목록 카드. 제목은 추가·삭제 뒤 포커스를 받는다. */
export function ManageCard({ title, count, description, headingRef, headingId, tight, children }: ManageCardProps) {
  const autoId = useId();
  const id = headingId ?? autoId;
  return (
    <Card as="section" padding="none" aria-labelledby={id} className={styles.card}>
      <div className={cx(styles.head, tight && styles.tight)}>
        <div className={styles.titleRow}>
          <h2 id={id} ref={headingRef} tabIndex={-1} className={styles.title}>{title}</h2>
          {count && <Badge>{count}</Badge>}
        </div>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {children}
    </Card>
  );
}

/** 목록이 비었을 때의 한 줄. 불러오지 못했으면 화면 위 알림이 대신 알린다. */
export function ListPlaceholder({ state, loading, empty }: { state: ListState; loading: string; empty: string }) {
  if (state === "loading") return <p role="status" className={styles.placeholder}>{loading}</p>;
  if (state === "empty") return <p className={styles.placeholder}>{empty}</p>;
  return null;
}

export function LimitCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" heading={title}>
      <p className={styles.description}>{children}</p>
      <p className={styles.limitLink}><TextLink href={PRO_HREF}>Pro 살펴보기</TextLink></p>
    </Card>
  );
}
