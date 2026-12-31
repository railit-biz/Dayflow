import { Amount, Badge, Button, Card, EmptyState, Marker, ProgressBar, formatAmount } from "@/components/ui";
import type { BudgetStatus } from "@/lib/budget-status";
import type { BudgetTone } from "@/lib/home-budget";
import { paydayBadge, type MonthBudget } from "@/screens/mobile/shared/budget";
import type { TxnType } from "@/types";
import styles from "../Home.module.css";

const BAR_TONE: Partial<Record<BudgetTone, BudgetStatus>> = { tight: "near", over: "over" };

export interface BudgetCardProps {
  budget: MonthBudget;
  /** 이번 달이 지난 비율(%). 쓴 돈이 이번 달 합계라 급여 주기가 아니라 달을 기준으로 둔다. */
  monthPct: number;
  onAddTxn: (type: TxnType) => void;
}

/** 남은 예산. 기록이 없거나 급여 기록이 없으면 그에 맞는 안내로 바뀐다. */
export function BudgetCard({ budget, monthPct, onAddTxn }: BudgetCardProps) {
  const { tone, remaining, reserved, usedPct } = budget;
  const hasBudget = tone !== "empty" && tone !== "noIncome";

  return (
    <Card as="section" padding="sm" aria-labelledby="m-budget-h" className={styles.budget}>
      <div className={styles.budgetHead}>
        <h2 id="m-budget-h" className={styles.budgetLabel}>
          {hasBudget ? "남은 예산" : "이번 달 지출"}
        </h2>
        {tone !== "empty" && <Badge tone="highlight">{paydayBadge(budget)}</Badge>}
      </div>

      {tone === "empty" && (
        <EmptyState
          compact
          title="이번 달 기록이 아직 없어요"
          description="＋ 버튼으로 '점심 9500'처럼 한 줄로 적어 보세요."
          action={<Button variant="primary" onClick={() => onAddTxn("out")}>기록하기</Button>}
        />
      )}

      {tone === "noIncome" && (
        <>
          <p className={styles.budgetValue}>
            <Amount value={budget.expense} type="out" size="2xl" className={styles.budgetAmount} />
          </p>
          <p className={styles.empty}>이번 달 월급을 기록하면 남은 예산을 계산해 드려요.</p>
          <Button className={styles.budgetAction} onClick={() => onAddTxn("in")}>수입 기록하기</Button>
        </>
      )}

      {hasBudget && (
        <>
          <p className={styles.budgetValue}>
            <Marker><Amount value={remaining} size="2xl" className={styles.budgetAmount} /></Marker>
          </p>
          <ProgressBar
            value={usedPct}
            tone={BAR_TONE[tone] ?? "normal"}
            marker={monthPct}
            label={`예산의 ${usedPct}% 사용, 이번 달은 ${monthPct}% 지났어요`}
          />
          <div className={styles.budgetFoot}>
            <span>쓴 돈 {formatAmount(budget.expense)} · {usedPct}%</span>
            {remaining > 0 ? (
              <span>오늘의 예산 <b>{formatAmount(budget.perDay)}</b></span>
            ) : (
              <span>{remaining === 0 ? "예산을 다 썼어요" : `${formatAmount(-remaining)} 넘었어요`}</span>
            )}
          </div>
          {remaining > 0 && reserved > 0 && (
            <p className={styles.empty}>예정 구독료 {formatAmount(reserved)} 제외</p>
          )}
        </>
      )}
    </Card>
  );
}
