import { useId } from "react";
import { Modal } from "@/components/Modal";
import { ModalCloseButton, ModalEditActions } from "@/components/ModalActions";
import { Amount, Chip, Field, Segmented } from "@/components/ui";
import layout from "@/components/ModalForm.module.css";
import { subscriptionCategoryOptions } from "@/data/subscriptions";
import type { SubCycle, SubStatus } from "@/types";
import { useSubForm, type UseSubFormOptions } from "./useSubForm";
import styles from "./SubFormModal.module.css";

const CYCLE_OPTIONS: { value: SubCycle; label: string }[] = [
  { value: "월", label: "매월" },
  { value: "년", label: "매년" },
];
const STATUS_OPTIONS: { value: SubStatus; label: string }[] = [
  { value: "active", label: "사용 중" },
  { value: "paused", label: "일시정지" },
];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** 구독 추가·수정 입력창. sub 가 없으면 추가. 색은 카테고리를 따라가므로 따로 고르지 않는다. */
export function SubFormDialog(props: UseSubFormOptions) {
  const formId = useId();
  const form = useSubForm(props);
  const { action, isNew, billing, summary } = form;
  const { cycle, setCycle, month, setMonth, day, setDay, limit, hint } = billing;

  return (
    <Modal label="구독" onClose={action.close}>
      <div className="modal-head">
        <div>
          <h3>{isNew ? "구독 추가" : "구독 수정"}</h3>
          <small>
            {isNew
              ? "매달·매년 빠져나가는 결제를 적어 두세요"
              : "금액이나 결제일을 바꾸거나 삭제할 수 있어요"}
          </small>
        </div>
        <ModalCloseButton action={action} />
      </div>

      <form
        id={formId}
        className={`modal-body ${layout.form}`}
        onSubmit={form.save}
        noValidate
      >
        <fieldset className={layout.fields} disabled={action.busy}>
          <Field label="서비스 이름" error={form.nameError}>
            <input
              value={form.name}
              onChange={(e) => form.setName(e.target.value)}
              placeholder="예: 넷플릭스"
              maxLength={40}
              autoComplete="off"
              // 모달 첫 입력 — 열자마자 바로 적을 수 있게 한다.
              autoFocus={isNew}
            />
          </Field>

          <div className={styles.row}>
            <Field label="금액" error={form.priceError} trailing="원">
              <input
                inputMode="numeric"
                value={form.price}
                onChange={(e) => form.setPrice(e.target.value)}
                placeholder="0"
                className={styles.num}
              />
            </Field>
            <div className={layout.group}>
              <span id={`${formId}-cycle`} className={layout.cap}>
                결제 주기
              </span>
              <Segmented
                aria-labelledby={`${formId}-cycle`}
                options={CYCLE_OPTIONS}
                value={cycle}
                onChange={setCycle}
                block
              />
            </div>
          </div>

          <div className={styles.row}>
            {cycle === "년" && (
              <Field label="결제 월">
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}월
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="결제일" hint={hint}>
              <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
                {DAYS.slice(0, limit).map((d) => (
                  <option key={d} value={d}>
                    {d}일
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className={layout.group}>
            <span id={`${formId}-cat`} className={layout.cap}>
              카테고리
            </span>
            <div
              className={layout.chipRow}
              role="group"
              aria-labelledby={`${formId}-cat`}
            >
              {subscriptionCategoryOptions(form.cat).map((c) => (
                <Chip
                  key={c.id}
                  size="sm"
                  selected={form.cat === c.id}
                  onClick={() => form.setCat(c.id)}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>

          {!isNew && (
            <div className={layout.group}>
              <span id={`${formId}-status`} className={layout.cap}>
                상태
              </span>
              <Segmented
                aria-labelledby={`${formId}-status`}
                options={STATUS_OPTIONS}
                value={form.status}
                onChange={form.setStatus}
                block
              />
              {form.status === "paused" && (
                <p className={styles.note}>
                  합계에서 빠지고 목록에는 남아요. 해지했다면 삭제해 주세요.
                </p>
              )}
            </div>
          )}

          {summary && (
            <p className={styles.summary}>
              1년이면 <b><Amount value={summary.perYear} /></b>
              {" · "}{summary.cycle === "월" ? "매월" : "한 달로 나누면"} <Amount value={summary.perMonth} />
            </p>
          )}
        </fieldset>
      </form>

      <ModalEditActions
        action={action}
        formId={formId}
        isExisting={!isNew}
        confirmDelete={form.confirmDelete}
        setConfirmDelete={form.setConfirmDelete}
        onDelete={form.remove}
      />
    </Modal>
  );
}
