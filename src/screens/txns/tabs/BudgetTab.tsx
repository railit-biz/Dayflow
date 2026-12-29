import type { Txn } from "@/types";
import { LedgerErrorNotice, OverBudgetNotice } from "../LedgerNotices";
import { listState } from "../ledgerForm";
import { useBudgetRows } from "../useBudgetRows";
import { useRuleForm } from "../useRuleForm";
import { BudgetForm } from "./BudgetForm";
import { BudgetList } from "./BudgetList";
import { LimitCard } from "./ManageCard";
import { useFormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

export function BudgetTab({ rows }: { rows: readonly Txn[] }) {
  const { budgets, over, busy, error, retry } = useBudgetRows(rows);
  const form = useRuleForm(rows, true);
  const editingId = form.editing?.id;
  const focus = useFormFocus(editingId);
  return (
    <>
      <OverBudgetNotice over={over} />
      <LedgerErrorNotice error={error} busy={busy} onRetry={retry} />
      <div className={styles.columns}>
        <div className={styles.main}>
          <BudgetList rows={budgets} state={listState(budgets.length, busy, error)} pro={form.pro} busy={busy}
            editingId={editingId} focus={focus} onEdit={form.edit}
            onRemove={(id) => void focus.remove(() => form.remove(id))} />
        </div>
        <div className={styles.side}>
          {(form.editing || !form.full) && <BudgetForm form={form} amountRef={focus.field}
            spent={budgets.find((row) => row.rule.id === editingId)?.spent ?? 0}
            onSubmit={() => void focus.submit(form.submit)} onCancel={() => focus.cancel(form.reset)} />}
          {form.full && <LimitCard title="예산 더 추가하기">
            무료 한도에 도달했어요. Pro에서는 개수 제한 없이 등록할 수 있어요.
          </LimitCard>}
        </div>
      </div>
    </>
  );
}
