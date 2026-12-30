import { Card } from "@/components/ui";
import { FREE_GOALS } from "@/lib/savings";
import { LedgerErrorNotice } from "@/screens/txns/LedgerNotices";
import { listState } from "@/screens/txns/ledgerForm";
import { useGoalForm } from "@/screens/txns/useGoalForm";
import { GoalList } from "./GoalList";
import { GoalForm } from "./InlineForms";
import { AddButton, LimitRow } from "./Panel";
import { useInlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

export function GoalsView({ onUpgrade }: { onUpgrade?: () => void }) {
  const form = useGoalForm();
  const { rows, busy, error, pro, editing, full } = form;
  const inline = useInlineForm(editing?.id, form.reset);
  const adding = inline.adding && !full;
  const notice = <LedgerErrorNotice error={error} busy={busy} onRetry={() => inline.retry(() => void form.retry())} />;
  const goalForm = (
    <GoalForm form={form} fieldRef={inline.field} notice={notice}
      onSubmit={() => void inline.submit(form.submit)} onCancel={inline.cancel} />
  );
  return (
    <>
      {!adding && !editing && notice}
      <GoalList rows={rows} state={listState(rows.length, busy, error)} pro={pro} busy={busy}
        editingId={editing?.id} editForm={goalForm} focus={inline}
        onEdit={(goal) => inline.openEdit(() => form.edit(goal))} onAskRemove={form.reset}
        onRemove={(goal) => void inline.remove(() => form.remove(goal))}>
        {!full && <div className={styles.foot}>
          {adding ? goalForm
            : <AddButton label="목표 추가" buttonRef={inline.addButton} busy={busy} onClick={inline.openAdd} />}
        </div>}
      </GoalList>
      {full && <Card padding="none" className={styles.panel}>
        <LimitRow title="목표 더 추가하기" onUpgrade={onUpgrade}>
          무료 플랜은 목표 {FREE_GOALS}개, Pro는 개수 제한 없이 관리할 수 있어요.
        </LimitRow>
      </Card>}
    </>
  );
}
