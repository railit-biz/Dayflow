import { ConfirmActions } from "@/components/ConfirmActions";
import { Badge, Button, formatAmount, ProgressBar } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { dotDate } from "@/lib/day-label";
import { FREE_GOALS, type GoalRow, type SavingsGoal } from "@/lib/savings";
import type { ListState } from "../ledgerForm";
import { countLabel, ListPlaceholder, ManageCard } from "./ManageCard";
import type { FormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

interface GoalListProps {
  rows: readonly GoalRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  focus?: Pick<FormFocus, "heading" | "trigger">;
  onEdit: (goal: SavingsGoal) => void;
  onRemove: (goal: SavingsGoal) => void;
  /** 삭제를 묻기 시작하면 고치던 폼을 닫는다. */
  onAskRemove: () => void;
}

export function GoalList({ rows, state, pro, busy, editingId, focus, onEdit, onRemove, onAskRemove }: GoalListProps) {
  return (
    <ManageCard title="저축 목표" headingRef={focus?.heading} count={countLabel(rows.length, pro ? null : FREE_GOALS)}
      description="현재까지 모은 금액을 직접 입력해요. 이번 달부터 목표일이 있는 달까지 남은 금액을 나눠 계산해요.">
      <ListPlaceholder state={state} loading="저축 목표를 불러오고 있어요…" empty="아직 저축 목표가 없어요. 모으고 싶은 금액과 날짜를 정해 보세요." />
      {rows.length > 0 && <ul aria-label="저축 목표 목록" className={styles.list}>
        {rows.map((row) => {
          const { goal, percent, stored } = row;
          const editing = goal.id === editingId;
          return (
            <li key={goal.id} className={styles.goal} data-editing={editing || undefined}>
              <b className={cx(styles.percent, stored && styles.stored)} aria-hidden="true">{percent}%</b>
              <div className={styles.goalBody}>
                <div className={styles.between}>
                  <span className={styles.name}><b>{goal.name}</b>{stored && <Badge>무료 한도 초과로 보관 중</Badge>}</span>
                  <span className={styles.numbers}>{dotDate(goal.deadline)}까지</span>
                </div>
                <ProgressBar value={percent} thin={stored} tone={stored ? "muted" : "normal"}
                  label={`${goal.name} 달성률`} valueText={`${percent}%`} />
                <div className={styles.between}>
                  <span><b>{formatAmount(goal.saved)}</b> <span className={styles.muted}>/ {formatAmount(goal.target)}</span></span>
                  <GoalRest row={row} />
                </div>
                <div className={styles.end}>
                  <ConfirmActions name={goal.name} label="삭제" variant="ghost" busy={busy} onOpen={onAskRemove}
                    confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${goal.name} 삭제 확정`}
                      onClick={() => onRemove(goal)}>삭제 확정</Button>}>
                    <Button ref={focus?.trigger(goal.id)} size="sm" disabled={busy || stored || editing}
                      aria-label={editing ? `${goal.name} 목표 수정 중` : `${goal.name} 목표 수정`}
                      onClick={() => onEdit(goal)}>{editing ? "수정 중" : "목표 수정"}</Button>
                  </ConfirmActions>
                </div>
              </div>
            </li>
          );
        })}
      </ul>}
    </ManageCard>
  );
}

function GoalRest({ row: { state, remaining, monthly } }: { row: GoalRow }) {
  if (state === "done") return <span className={styles.numbers}><b>목표 달성!</b></span>;
  if (state === "overdue") return <span className={styles.numbers}>기한 지남 · {formatAmount(remaining)} 남음</span>;
  return (
    <span className={styles.numbers}>
      {formatAmount(remaining)} 남음 · 매월 <b>{formatAmount(monthly ?? 0)}</b> 필요
    </span>
  );
}
