import type { ReactNode } from "react";
import { Button, Card } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { saveFailure } from "@/data/source/save-error";
import { SAVE_FAILED } from "@/hooks/useFormAction";
import styles from "./StickyNotes.module.css";

export interface PaperProps {
  className?: string;
  /** PC 홈 보드 위에 놓는다. 없으면 혼자 서는 카드(모바일)이고 누르는 곳이 44px 로 커진다. */
  onBoard?: boolean;
}

export function SaveError({ reason, onRetry }: { reason?: unknown; onRetry: () => void }) {
  return (
    <div className={styles.saveError}>
      <span role="alert">{saveFailure(reason, SAVE_FAILED)}</span>
      <Button size="sm" onClick={onRetry}>다시 저장</Button>
    </div>
  );
}

/** 카드 — 머리줄(제목 + 오른쪽 동작)과 본문. 보드 위에서는 한 단계 낮은 제목을 쓴다. */
export function Panel({
  onBoard = false,
  heading,
  actions,
  className,
  children,
}: PaperProps & { heading: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <Card
      as="section"
      padding="sm"
      headingLevel={onBoard ? 3 : 2}
      touchHead={!onBoard}
      className={cx(onBoard ? styles.paper : styles.deskCard, className)}
      heading={heading}
      actions={actions}
    >
      {children}
    </Card>
  );
}
