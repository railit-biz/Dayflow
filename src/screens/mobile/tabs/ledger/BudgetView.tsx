import { Card } from "@/components/ui";
import { LedgerErrorNotice, OverBudgetNotice } from "@/screens/txns/LedgerNotices";
import { listState } from "@/screens/txns/ledgerForm";
import { useBudgetRows } from "@/screens/txns/useBudgetRows";
import { useRuleForm } from "@/screens/txns/useRuleForm";
import type { Txn } from "@/types";
import { BudgetList } from "./BudgetList";
import { AmountForm, BudgetForm } from "./InlineForms";
import { AddButton, LimitRow } from "./Panel";
import { useInlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

export function BudgetView({ rows, onUpgrade }: { rows: readonly Txn[]; onUpgrade?: () => void }) {
  const { budgets, over, busy, error, retry } = useBudgetRows(rows);
  const form = useRuleForm(rows, true);
  const editingId = form.editing?.id;
  const inline = useInlineForm(editingId, form.reset);
  const adding = inline.adding && !form.full;
  const notice = <LedgerErrorNotice error={error} busy={busy} onRetry={retry} />;
  const formProps = {
    form, notice, fieldRef: inline.field, onSubmit: () => void inline.submit(form.submit), onCancel: inline.cancel,
  };
  return (
    <>
      <OverBudgetNotice over={over} />
      {!adding && !editingId && notice}
      <BudgetList rows={budgets} state={listState(budgets.length, busy, error)} pro={form.pro} busy={busy}
        editingId={editingId} editForm={<AmountForm {...formProps} />} focus={inline}
        onEdit={(id) => inline.openEdit(() => form.edit(id))}
        onRemove={(id) => void inline.remove(() => form.remove(id))}>
        {!form.full && <div className={styles.foot}>
          {adding ? <BudgetForm {...formProps} />
            : <AddButton label="예산 추가" buttonRef={inline.addButton} busy={busy} onClick={inline.openAdd} />}
        </div>}
      </BudgetList>
      {form.full && <Card padding="none" className={styles.panel}>
        <LimitRow title="예산 더 추가하기" onUpgrade={onUpgrade}>
          무료 한도에 도달했어요. Pro에서는 개수 제한 없이 등록할 수 있어요.
        </LimitRow>
      </Card>}
    </>
  );
}
