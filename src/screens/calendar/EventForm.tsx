import { useId, useState } from "react";
import { Icon } from "@/components/Icon";
import { DELETE_FAILED, ModalCloseButton, ModalEditActions } from "@/components/ModalActions";
import { Checkbox, Chip, Dot, Field, Segmented } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import layout from "@/components/ModalForm.module.css";
import { EVENT_CATEGORY_COLORS } from "@/lib/categories";
import type { EventDraft, EventRepeat } from "@/types";
import { useEventForm, type UseEventFormOptions } from "./useEventForm";
import styles from "./EventModal.module.css";

const REPEAT_OPTIONS: ReadonlyArray<{ value: EventRepeat; label: string }> = [
  { value: "none", label: "안 함" },
  { value: "매일", label: "매일" },
  { value: "매주", label: "매주" },
  { value: "매월", label: "매월" },
];

export interface EventFormProps extends UseEventFormOptions {
  onDelete?: (event: EventDraft) => Promise<unknown>;
  /** 빠른 입력에서 넘어왔을 때만 — 되돌아가는 버튼을 보인다. */
  onBack?: () => void;
}

/** 일정 추가·수정 폼. 색은 분류를 따라가므로 따로 고르지 않는다. */
export function EventForm({ onDelete, onBack, ...options }: EventFormProps) {
  const { action, draft } = options;
  const formId = useId();
  const form = useEventForm(options);
  // 장소·메모는 적은 게 있을 때만 처음부터 펼친다.
  const [more, setMore] = useState<"closed" | "shown" | "opened">(draft.place || draft.memo ? "shown" : "closed");

  return (
    <>
      <div className="modal-head">
        <div>
          <h3>{form.isExisting ? "일정 수정" : "일정 추가"}</h3>
          <small>
            {form.isExisting ? "내용을 바꾸거나 삭제할 수 있어요" : "제목과 날짜만 적어도 저장돼요"}
          </small>
        </div>
        <ModalCloseButton action={action} />
      </div>

      <form id={formId} className={`modal-body ${layout.form}`} onSubmit={form.save} noValidate>
        <fieldset className={layout.fields} disabled={action.busy}>
          <Field label="제목" error={form.titleError}>
            <input
              value={form.title}
              onChange={(e) => form.setTitle(e.target.value)}
              placeholder="예: 팀 회의"
              maxLength={80}
              autoComplete="off"
              autoFocus
            />
          </Field>

          <div className={cx(styles.when, form.allDay && styles.whenDays)}>
            <Field label="날짜" className={styles.whenDate} error={form.dateError}>
              <input type="date" value={form.date} onChange={(e) => form.changeDate(e.target.value)} required />
            </Field>
            {form.canSpan && (
              <Field label="끝 날짜" error={form.endDateError}>
                <input type="date" value={form.endDate} min={form.date} onChange={(e) => form.setEndDate(e.target.value)} />
              </Field>
            )}
            {!form.allDay && (
              <>
                <Field label="시작" error={form.startError}>
                  <input type="time" value={form.startTime} onChange={(e) => form.changeStart(e.target.value)} />
                </Field>
                <Field label="끝" error={form.endError}>
                  <input type="time" value={form.endTime} onChange={(e) => form.setEndTime(e.target.value)} />
                </Field>
              </>
            )}
          </div>
          <Checkbox
            label="하루 종일"
            className={styles.allDay}
            checked={form.allDay}
            onChange={(e) => form.setAllDay(e.target.checked)}
          />

          <div className={layout.group}>
            <span id={`${formId}-repeat`} className={layout.cap}>반복</span>
            <Segmented
              aria-labelledby={`${formId}-repeat`}
              options={REPEAT_OPTIONS}
              value={form.repeat}
              onChange={form.setRepeat}
              block
            />
          </div>

          <div className={layout.group}>
            <span id={`${formId}-cat`} className={layout.cap}>분류</span>
            <div className={layout.chipRow} role="group" aria-labelledby={`${formId}-cat`}>
              {EVENT_CATEGORY_COLORS.map(([name, color]) => (
                <Chip key={name} size="sm" selected={form.cat === name} onClick={() => form.setCat(name)}>
                  <Dot color={color} className={styles.chipDot} />
                  {name}
                </Chip>
              ))}
            </div>
          </div>

          {more === "closed" ? (
            <button type="button" className={layout.more} onClick={() => setMore("opened")}>
              <Icon name="plus" size={16} /> 장소·메모 적기
            </button>
          ) : (
            <>
              <Field label="장소">
                <input
                  value={form.place}
                  onChange={(e) => form.setPlace(e.target.value)}
                  placeholder="예: 회의실 A, Zoom"
                  // 누른 버튼이 사라지므로 새로 열린 첫 칸으로 포커스를 옮긴다.
                  autoFocus={more === "opened"}
                />
              </Field>
              <Field label="메모">
                <textarea
                  rows={2}
                  value={form.memo}
                  onChange={(e) => form.setMemo(e.target.value)}
                  placeholder="준비물이나 참고할 내용"
                />
              </Field>
            </>
          )}
        </fieldset>
      </form>

      <ModalEditActions
        action={action}
        formId={formId}
        isExisting={form.isExisting}
        confirmDelete={form.confirmDelete}
        setConfirmDelete={form.setConfirmDelete}
        onDelete={form.isExisting && onDelete
          ? () => void action.run(() => onDelete(draft), DELETE_FAILED)
          : undefined}
        onBack={onBack}
      />
    </>
  );
}
