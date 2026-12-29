import { FREE_GOALS } from "@/lib/savings";
import { LedgerErrorNotice } from "../LedgerNotices";
import { listState } from "../ledgerForm";
import { useGoalForm } from "../useGoalForm";
import { GoalForm } from "./GoalForm";
import { GoalList } from "./GoalList";
import { LimitCard } from "./ManageCard";
import { useFormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

export function GoalsTab() {
  const form = useGoalForm();
  const { rows, busy, error, pro, editing, full } = form;
  const focus = useFormFocus(editing?.id);
  return (
    <>
      <LedgerErrorNotice error={error} busy={busy} onRetry={() => void form.retry()} />
      <div className={styles.columns}>
        <div className={styles.main}>
          <GoalList rows={rows} state={listState(rows.length, busy, error)} pro={pro} busy={busy}
            editingId={editing?.id} focus={focus} onEdit={form.edit} onAskRemove={form.reset}
            onRemove={(goal) => void focus.remove(() => form.remove(goal))} />
        </div>
        <div className={styles.side}>
          {(editing || !full) && <GoalForm form={form} firstRef={focus.field}
            onSubmit={() => void focus.submit(form.submit)} onCancel={() => focus.cancel(form.reset)} />}
          {full && <LimitCard title="목표 더 추가하기">
            무료 플랜은 목표 {FREE_GOALS}개, Pro는 개수 제한 없이 관리할 수 있어요.
          </LimitCard>}
        </div>
      </div>
    </>
  );
}
