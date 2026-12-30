import type { ReactNode } from "react";
import { Badge, Button, formatAmount, ProgressBar } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import { FREE_GOALS, type GoalRow, type SavingsGoal } from "@/lib/savings";
import type { ListState } from "@/screens/txns/ledgerForm";
import { countLabel } from "@/screens/txns/tabs/ManageCard";
import { DeleteActions } from "./DeleteActions";
import { Panel, PanelPlaceholder } from "./Panel";
import type { InlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

interface GoalListProps {
  rows: readonly GoalRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  editForm?: ReactNode;
  focus?: Pick<InlineForm, "heading" | "trigger">;
  onEdit: (goal: SavingsGoal) => void;
  onRemove: (goal: SavingsGoal) => void;
  /** 삭제를 묻기 시작하면 고치던 폼을 닫는다. */
  onAskRemove: () => void;
  /** 목록 아래의 추가 버튼·폼 */
  children?: ReactNode;
}

export function GoalList({ rows, state, pro, busy, editingId, editForm, focus, onEdit, onRemove, onAskRemove, children }: GoalListProps) {
  return (
    <Panel title="저축 목표" headingRef={focus?.heading} count={countLabel(rows.length, pro ? null : FREE_GOALS)}
      description="현재까지 모은 금액을 직접 입력해요. 이번 달부터 목표일이 있는 달까지 남은 금액을 나눠 계산해요.">
      <PanelPlaceholder state={state} loading="저축 목표를 불러오고 있어요…" empty="아직 저축 목표가 없어요. 모으고 싶은 금액과 날짜를 정해 보세요." />
      {rows.length > 0 && <ul aria-label="저축 목표 목록" className={styles.list}>
        {rows.map((row) => {
          const { goal, percent, stored } = row;
          const editing = goal.id === editingId;
          return (
            <li key={goal.id} className={styles.item} data-editing={editing || undefined}>
              <div className={styles.goalHead}>
                <span className={styles.lines}>
                  <b className={styles.goalName}>{goal.name}</b>
                  <span className={styles.caption}>{dotDate(goal.deadline)}까지</span>
                  {stored && <Badge>무료 한도 초과로 보관 중</Badge>}
                </span>
                {/* 달성률은 막대가 읽어 준다. */}
                <b className={stored ? styles.storedPercent : styles.percent} aria-hidden="true">{percent}%</b>
              </div>
              <ProgressBar value={percent} tone={stored ? "muted" : "normal"} label={`${goal.name} 달성률`} valueText={`${percent}%`} />
              <div className={styles.lines}>
                <span className={styles.numbers}><b>{formatAmount(goal.saved)}</b> / {formatAmount(goal.target)}</span>
                <GoalRest row={row} />
              </div>
              {editing ? editForm : (
                <DeleteActions name={goal.name} busy={busy} onAsk={onAskRemove} onRemove={() => onRemove(goal)}>
                  <Button ref={focus?.trigger(goal.id)} size="sm" disabled={busy || stored} aria-label={`${goal.name} 목표 수정`}
                    onClick={() => onEdit(goal)}>목표 수정</Button>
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

function GoalRest({ row: { state, remaining, monthly } }: { row: GoalRow }) {
  if (state === "done") return <span className={styles.numbers}><b>목표 달성!</b></span>;
  if (state === "overdue") return <span className={styles.numbers}>기한 지남 · {formatAmount(remaining)} 남음</span>;
  return (
    <span className={styles.numbers}>
      {formatAmount(remaining)} 남음 · 매월 <b>{formatAmount(monthly ?? 0)}</b> 필요
    </span>
  );
}
