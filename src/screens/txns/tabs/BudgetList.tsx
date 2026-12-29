import { ConfirmActions } from "@/components/ConfirmActions";
import { Badge, Button, formatAmount, ProgressBar } from "@/components/ui";
import { BUDGET_STATUS_LABEL } from "@/lib/budget-status";
import { FREE_RULES, type BudgetRow } from "@/lib/ledger-rules";
import type { ListState } from "../ledgerForm";
import { countLabel, ListPlaceholder, ManageCard } from "./ManageCard";
import type { FormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

interface BudgetListProps {
  rows: readonly BudgetRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  focus?: Pick<FormFocus, "heading" | "trigger">;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
}

export function BudgetList({ rows, state, pro, busy, editingId, focus, onEdit, onRemove }: BudgetListProps) {
  return (
    <ManageCard title="이번 달 분류별 예산" headingRef={focus?.heading}
      count={countLabel(rows.length, pro ? null : FREE_RULES)}
      description="매달 같은 금액을 적용하고, 이번 달 지출이 넘으면 이곳에 알려드려요.">
      <ListPlaceholder state={state} loading="예산을 불러오고 있어요…" empty="아직 등록한 예산이 없어요. 분류와 금액을 정해 추가해 보세요." />
      {rows.length > 0 && <ul aria-label="분류별 예산" className={styles.list}>
        {rows.map((row) => {
          const { rule, stopped } = row;
          const editing = rule.id === editingId;
          return (
            <li key={rule.id} className={styles.budget} data-editing={editing || undefined}>
              {stopped ? <StoppedBudget row={row} /> : <BudgetUsageLines row={row} />}
              <div className={styles.between}>
                <BudgetNumbers row={row} />
                <ConfirmActions name={`${rule.label} 예산`} label="삭제" variant="ghost" busy={busy} note="기존 거래는 그대로 남아요."
                  confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${rule.label} 삭제 확정`}
                    onClick={() => onRemove(rule.id)}>삭제 확정</Button>}>
                  <Button ref={focus?.trigger(rule.id)} size="sm" disabled={busy || stopped || editing}
                    aria-label={editing ? `${rule.label} 금액 수정 중` : `${rule.label} 금액 수정`}
                    onClick={() => onEdit(rule.id)}>{editing ? "수정 중" : "금액 수정"}</Button>
                </ConfirmActions>
              </div>
            </li>
          );
        })}
      </ul>}
    </ManageCard>
  );
}

function BudgetUsageLines({ row: { rule, spent, usage } }: { row: BudgetRow }) {
  const { status, percent, remaining, excess } = usage;
  // 예산에 딱 맞게 쓴 것은 넘은 게 아니다.
  const exact = status === "over" && excess === 0;
  const rest = exact ? "예산을 다 썼어요" : excess > 0 ? `${formatAmount(excess)} 초과` : `${formatAmount(remaining)} 남음`;
  return (
    <>
      <div className={styles.between}>
        <span className={styles.name}>
          <b>{rule.label}</b>
          {status === "near" && <Badge tone="highlight">{BUDGET_STATUS_LABEL.near}</Badge>}
          {excess > 0 && <Badge tone="alert">{BUDGET_STATUS_LABEL.over}</Badge>}
        </span>
        <b className={excess > 0 ? styles.over : styles.rest}>{rest}</b>
      </div>
      <ProgressBar value={percent} tone={status} label={`${rule.category} 예산 사용률`} valueText={`${percent}% 사용, ${rest}`}
        mark={excess > 0 ? (rule.amount / spent) * 100 : undefined} />
    </>
  );
}

const StoppedBudget = ({ row: { rule } }: { row: BudgetRow }) => (
  <span className={styles.name}><b>{rule.label}</b><Badge>무료 한도 초과로 중지됨</Badge></span>
);

function BudgetNumbers({ row: { rule, spent, usage, stopped } }: { row: BudgetRow }) {
  if (stopped) return <span className={styles.numbers}>예산 {formatAmount(rule.amount)}</span>;
  return (
    <span className={styles.numbers}>
      <b>{usage.percent}%</b> · {formatAmount(spent)} 사용 / 예산 {formatAmount(rule.amount)}
    </span>
  );
}
