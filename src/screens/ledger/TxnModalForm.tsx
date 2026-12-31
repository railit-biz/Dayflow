import { useId, useState } from "react";
import { Icon } from "@/components/Icon";
import { DELETE_FAILED, ModalCloseButton, ModalEditActions, SAVE_FAILED, type ModalAction } from "@/components/ModalActions";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Chip, Field } from "@/components/ui";
import { useTxnForm } from "@/hooks/useTxnForm";
import type { TxnDraft } from "@/types";
import form from "@/components/ModalForm.module.css";
import styles from "./TxnModal.module.css";

/** 기록 폼 — 추가·수정 공용. 결제 수단은 저장되는 필드가 아니라서 입력받지 않는다. */
export function TxnModalForm({
  action,
  draft,
  onDelete,
  onSave,
  onBack,
}: {
  action: ModalAction;
  draft: TxnDraft;
  onDelete: ((txn: TxnDraft) => Promise<unknown>) | undefined;
  onSave: (txn: TxnDraft) => Promise<unknown>;
  /** 빠른 기록에서 넘어왔을 때만 — 되돌아가는 버튼을 보인다. */
  onBack?: () => void;
}) {
  const formId = useId();
  const isExisting = draft.id != null;
  const [confirmDel, setConfirmDel] = useState(false);
  const {
    type, changeType, cats, cat, setCat, label, setLabel,
    counterparty, setCounterparty, note, setNote,
    date, setDate, time, setTime, amount, setAmount, amountError, dateError, submit,
  } = useTxnForm(draft, (next) => {
    if (!confirmDel && !action.busy) void action.run(() => onSave(next), SAVE_FAILED);
  });
  const [showNote, setShowNote] = useState(!!note);

  const deleteTxn = isExisting && onDelete
    ? () => void action.run(() => onDelete(draft), DELETE_FAILED)
    : undefined;

  return (
    <>
      <div className="modal-head">
        <div>
          <h3>{isExisting ? "기록 수정" : "기록 추가"}</h3>
          <small>
            {isExisting
              ? "내용을 바꾸거나 삭제할 수 있어요"
              : onBack
                ? "금액만 적어도 저장돼요"
                : "복사한 내용을 고쳐서 새로 저장해요"}
          </small>
        </div>
        <ModalCloseButton action={action} />
      </div>

      <form id={formId} className={`modal-body ${form.form}`} onSubmit={submit} noValidate>
        <fieldset className={form.fields} disabled={action.busy}>
          <TxnTypeSelector
            value={type}
            onChange={changeType}
            size="lg"
          />

          <Field label="금액" className={styles.amountField} error={amountError} trailing="원">
            <input
              className={`${styles.amountInput} ${type === "in" ? styles.in : ""}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>

          <div className={form.pair}>
            <Field label="내용">
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={type === "in" ? "예: 12월 월급" : "예: 점심, 스타벅스"}
                maxLength={60}
                autoComplete="off"
              />
            </Field>
            <Field label={type === "in" ? "입금자" : "받는 분"}>
              <input
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder="이름 또는 업체명 (선택)"
                autoComplete="off"
              />
            </Field>
          </div>

          <div className={form.group}>
            <span id={`${formId}-cat`} className={form.cap}>
              분류
            </span>
            <div className={form.chipRow} role="group" aria-labelledby={`${formId}-cat`}>
              {cats.map((c) => (
                <Chip key={c} size="sm" selected={cat === c} onClick={() => setCat(c)}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>

          <div className={form.pair}>
            <Field label="날짜" error={dateError}>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field label="시간">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>

          {showNote ? (
            <Field label="메모">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="덧붙일 설명"
                maxLength={120}
              />
            </Field>
          ) : (
            <button type="button" className={form.more} onClick={() => setShowNote(true)}>
              <Icon name="plus" size={16} /> 메모 적기
            </button>
          )}
        </fieldset>
      </form>

      <ModalEditActions
        action={action}
        formId={formId}
        isExisting={isExisting}
        confirmDelete={confirmDel}
        setConfirmDelete={setConfirmDel}
        onDelete={deleteTxn}
        onBack={onBack}
      />
    </>
  );
}
