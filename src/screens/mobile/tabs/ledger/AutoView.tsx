import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useLedgerRules } from "@/data/LedgerProvider";
import { repeatRows } from "@/lib/ledger-rules";
import { LedgerErrorNotice } from "@/screens/txns/LedgerNotices";
import { listState } from "@/screens/txns/ledgerForm";
import { CANDIDATES_ID } from "@/screens/txns/txnTabs";
import { useCategoryForm } from "@/screens/txns/useCategoryForm";
import { usePaymentCandidates, type PaymentCandidate } from "@/screens/txns/usePaymentCandidates";
import { useRuleForm } from "@/screens/txns/useRuleForm";
import type { Txn } from "@/types";
import { CandidateList } from "./CandidateList";
import { CategoryRuleList } from "./CategoryRuleList";
import { AmountForm, CategoryForm, RepeatForm } from "./InlineForms";
import { AddButton, LimitRow } from "./Panel";
import { RepeatList } from "./RepeatList";
import { useInlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

interface AutoViewProps {
  rows: readonly Txn[];
  onUpgrade?: () => void;
}

export function AutoView({ rows, onUpgrade }: AutoViewProps) {
  const payments = usePaymentCandidates(rows);
  const heading = useRef<HTMLHeadingElement>(null);
  const { visible } = payments;

  // 등록에 실패하면 누른 후보 목록이 사라지고 오류는 화면 위쪽에 나온다. 그 자리로 옮겨 이유를 알린다.
  const errorLine = useRef<HTMLDivElement>(null);
  const addRepeat = async (item: PaymentCandidate) => {
    if (await payments.addRepeat(item)) return;
    requestAnimationFrame(() => {
      errorLine.current?.focus({ preventScroll: true });
      errorLine.current?.scrollIntoView({ block: "center" });
    });
  };

  // 분석의 "확인하기"로 오면 후보 제목부터 읽는다. 후보는 규칙과 구독을 확인한 뒤에 나타난다.
  const arrived = useRef(false);
  useEffect(() => {
    if (!visible || arrived.current || window.location.hash !== `#${CANDIDATES_ID}`) return;
    arrived.current = true;
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
  }, [visible]);

  return (
    <>
      <Repeats rows={rows} onUpgrade={onUpgrade} errorLine={errorLine} />
      {visible && <CandidateList {...payments} headingRef={heading} statusRef={payments.statusLine}
        onSubscribe={(item) => void payments.addSubscription(item)} onRepeat={(item) => void addRepeat(item)} />}
      <Categories onUpgrade={onUpgrade} />
    </>
  );
}

function Repeats({ rows, onUpgrade, errorLine }: AutoViewProps & { errorLine: RefObject<HTMLDivElement | null> }) {
  const { rules, pro, busy, error, run } = useLedgerRules();
  const repeats = useMemo(() => repeatRows(rules, pro), [rules, pro]);
  const form = useRuleForm(rows, false);
  const editingId = form.editing?.id;
  const inline = useInlineForm(editingId, form.reset);
  const adding = inline.adding && !form.full;
  const notice = <LedgerErrorNotice error={error} busy={busy} onRetry={() => void run()} />;
  const formProps = {
    form, notice, fieldRef: inline.field, onSubmit: () => void inline.submit(form.submit), onCancel: inline.cancel,
  };
  return (
    <>
      {error && !adding && !editingId && <div ref={errorLine} tabIndex={-1}>{notice}</div>}
      <RepeatList rows={repeats} state={listState(repeats.length, busy, error)} pro={pro} busy={busy}
        editingId={editingId} editForm={<AmountForm {...formProps} />} focus={inline}
        onEdit={(id) => inline.openEdit(() => form.edit(id))}
        onRemove={(id) => void inline.remove(() => form.remove(id))}>
        <div className={styles.foot}>
          {form.full ? (
            <LimitRow title="반복 거래 더 추가하기" onUpgrade={onUpgrade}>
              무료 한도에 도달했어요. Pro에서는 개수 제한 없이 등록할 수 있어요.
            </LimitRow>
          ) : adding ? <RepeatForm {...formProps} />
            : <AddButton label="반복 거래 추가" buttonRef={inline.addButton} busy={busy} onClick={inline.openAdd} />}
        </div>
      </RepeatList>
    </>
  );
}

function Categories({ onUpgrade }: { onUpgrade?: () => void }) {
  const form = useCategoryForm();
  const { rows, pro, busy, error } = form;
  const inline = useInlineForm(undefined, () => form.setParty(""));
  const notice = <LedgerErrorNotice error={error} busy={busy} />;
  return (
    <CategoryRuleList rows={rows} pro={pro} busy={busy} state={listState(rows.length, busy, error)} headingRef={inline.heading}
      onRemove={(id) => void inline.remove(() => form.remove(id))}>
      {error && !inline.adding && <div className={styles.notice}>{notice}</div>}
      {/* 한도가 차도 이미 있는 상대방의 분류는 바꿀 수 있어 추가 버튼을 남긴다. */}
      <div className={styles.foot}>
        {inline.adding ? (
          <CategoryForm form={form} fieldRef={inline.field} notice={notice}
            onSubmit={() => void inline.submit(form.submit)} onCancel={inline.cancel} />
        ) : <AddButton label="분류 규칙 추가" buttonRef={inline.addButton} busy={busy} onClick={inline.openAdd} />}
      </div>
      {form.full && <div className={styles.foot}>
        <LimitRow title="분류 규칙 더 추가하기" onUpgrade={onUpgrade}>Pro에서는 개수 제한 없이 등록할 수 있어요.</LimitRow>
      </div>}
    </CategoryRuleList>
  );
}
