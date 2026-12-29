import type { ReactNode } from "react";
import { PlanComparison } from "@/components/billing/PlanComparison";
import { Card } from "@/components/ui";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { PlanCard, type PlanCardProps } from "./PlanCard";
import styles from "./PlanCard.module.css";

export interface AccountViewProps extends PlanCardProps {
  /** 결제 내역. 스스로 조회하는 부품이라 자리만 내준다. */
  history?: ReactNode;
}

export const AccountView = ({ history, ...card }: AccountViewProps) => (
  <>
    <PlanCard {...card} />
    {card.plan.access === "free" && (
      <Card as="section" padding="none" aria-label="무료와 Pro 비교">
        <h2 className={styles.compareTitle}>무료와 Pro 비교</h2>
        <PlanComparison onFree />
      </Card>
    )}
    {history}
    <p className={styles.legal}>
      <a href={TERMS_PATH} target="_blank" rel="noreferrer">이용약관</a>
      {" · "}
      <a href={PRIVACY_PATH} target="_blank" rel="noreferrer">개인정보처리방침</a>
    </p>
  </>
);
