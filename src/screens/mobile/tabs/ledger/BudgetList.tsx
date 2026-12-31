import type { ReactNode } from "react";
import { Badge, Button, formatAmount, ProgressBar } from "@/components/ui";
import { BUDGET_STATUS_LABEL } from "@/lib/budget-status";
import { FREE_RULES, type BudgetRow } from "@/lib/ledger-rules";
import type { ListState } from "@/screens/txns/ledgerForm";
import { countLabel } from "@/screens/txns/tabs/ManageCard";
import { DeleteActions } from "./DeleteActions";
import { Panel, PanelPlaceholder } from "./Panel";
import type { InlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

interface BudgetListProps {
  rows: readonly BudgetRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  /** 고치는 항목 안에 펼칠 폼 */
  editForm?: ReactNode;
  focus?: Pick<InlineForm, "heading" | "trigger">;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  /** 목록 아래의 추가 버튼·폼 */
  children?: ReactNode;
}

export function BudgetList({ rows, state, pro, busy, editingId, editForm, focus, onEdit, onRemove, children }: BudgetListProps) {
  return (
    <Panel title="이번 달 분류별 예산" headingRef={focus?.heading} count={countLabel(rows.length, pro ? null : FREE_RULES)}
      description="매달 같은 금액을 적용하고, 이번 달 지출이 넘으면 이곳에 알려드려요.">
      <PanelPlaceholder state={state} loading="예산을 불러오고 있어요…" empty="아직 등록한 예산이 없어요. 분류와 금액을 정해 추가해 보세요." />
      {rows.length > 0 && <ul aria-label="분류별 예산" className={styles.list}>
        {rows.map((row) => {
          const { rule, stopped } = row;
          const editing = rule.id === editingId;
          return (
            <li key={rule.id} className={styles.item} data-editing={editing || undefined}>
              {stopped ? <StoppedBudget row={row} /> : <BudgetUsageLines row={row} />}
              {editing ? editForm : (
                <DeleteActions name={`${rule.label} 예산`} busy={busy} note="기존 거래는 그대로 남아요." onRemove={() => onRemove(rule.id)}>
                  <Button ref={focus?.trigger(rule.id)} size="sm" disabled={busy || stopped} aria-label={`${rule.label} 금액 수정`}
                    onClick={() => onEdit(rule.id)}>금액 수정</Button>
                </DeleteActions>
              )}
            </li>
          );
        })}
      </ul>}
      {children}
    </Panel>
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
      <p className={styles.numbers}><b>{percent}%</b> · {formatAmount(spent)} 사용 / 예산 {formatAmount(rule.amount)}</p>
    </>
  );
}

const StoppedBudget = ({ row: { rule } }: { row: BudgetRow }) => (
  <>
    <span className={styles.name}><b>{rule.label}</b><Badge>무료 한도 초과로 중지됨</Badge></span>
    <p className={styles.numbers}>예산 {formatAmount(rule.amount)}</p>
  </>
);
