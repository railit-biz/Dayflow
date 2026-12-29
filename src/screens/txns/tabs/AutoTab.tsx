import { useEffect, useMemo, useRef } from "react";
import { useLedgerRules } from "@/data/LedgerProvider";
import { repeatRows } from "@/lib/ledger-rules";
import type { Txn } from "@/types";
import { LedgerErrorNotice } from "../LedgerNotices";
import { listState } from "../ledgerForm";
import { CANDIDATES_ID } from "../txnTabs";
import { useCategoryForm } from "../useCategoryForm";
import { usePaymentCandidates } from "../usePaymentCandidates";
import { useRuleForm } from "../useRuleForm";
import { CandidateCard } from "./CandidateCard";
import { CategoryRulesCard } from "./CategoryRulesCard";
import { RepeatCard } from "./RepeatCard";
import { RepeatForm } from "./RepeatForm";
import { useFormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

export function AutoTab({ rows }: { rows: readonly Txn[] }) {
  const { rules, pro, busy, error, run } = useLedgerRules();
  const repeats = useMemo(() => repeatRows(rules, pro), [rules, pro]);
  const form = useRuleForm(rows, false);
  const focus = useFormFocus(form.editing?.id);
  const payments = usePaymentCandidates(rows);
  const category = useCategoryForm();
  const categoryFocus = useFormFocus();
  const candidateHeading = useRef<HTMLHeadingElement>(null);
  const { visible } = payments;

  // 내역 탭의 "확인하기"로 오면 후보 제목부터 읽는다. 후보는 규칙과 구독을 확인한 뒤에 나타난다.
  const arrived = useRef(false);
  useEffect(() => {
    if (!visible || arrived.current || window.location.hash !== `#${CANDIDATES_ID}`) return;
    arrived.current = true;
    candidateHeading.current?.focus();
    candidateHeading.current?.scrollIntoView({ block: "start" });
  }, [visible]);

  return (
    <>
      <LedgerErrorNotice error={error} busy={busy} onRetry={() => void run()} />
      <div className={styles.columns}>
        <div className={styles.main}>
          <RepeatCard rows={repeats} state={listState(repeats.length, busy, error)} pro={pro} busy={busy}
            editingId={form.editing?.id} focus={focus} onEdit={form.edit}
            onRemove={(id) => void focus.remove(() => form.remove(id))}>
            <RepeatForm form={form} amountRef={focus.field}
              onSubmit={() => void focus.submit(form.submit)} onCancel={() => focus.cancel(form.reset)} />
          </RepeatCard>
          {visible && <CandidateCard {...payments} headingRef={candidateHeading} statusRef={payments.statusLine}
            onSubscribe={(item) => void payments.addSubscription(item)} onRepeat={(item) => void payments.addRepeat(item)} />}
        </div>
        <div className={styles.side}>
          <CategoryRulesCard form={category} headingRef={categoryFocus.heading} partyRef={categoryFocus.field}
            onSubmit={() => void categoryFocus.submit(category.submit)}
            onRemove={(id) => void categoryFocus.remove(() => category.remove(id))} />
        </div>
      </div>
    </>
  );
}
