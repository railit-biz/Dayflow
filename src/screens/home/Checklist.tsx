"use client";

import { useId, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { Card, Checkbox, EmptyState, Field, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import type { ChecklistTask } from "@/types";
import { useChecklistPanel } from "./useChecklistPanel";
import styles from "./Checklist.module.css";

/** 홈 "오늘 할 일" — 추가·완료·삭제. 끝낸 일은 맨 아래에 접어 둔다. */
export function Checklist() {
  return <ChecklistView {...useChecklistPanel()} />;
}

export interface ChecklistViewProps {
  pending: readonly ChecklistTask[];
  completed: readonly ChecklistTask[];
  /** 새 할 일 칸의 글 */
  input: string;
  saving: boolean;
  error: string;
  /** 화면 낭독기에 알릴 저장 결과 */
  announcement: string;
  completedOpen: boolean;
  onInput: (text: string) => void;
  onAdd: () => void;
  onToggle: (task: ChecklistTask) => void;
  onRemove: (task: ChecklistTask) => void;
  onToggleCompleted: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  completedRef?: RefObject<HTMLButtonElement | null>;
}

export function ChecklistView({
  pending, completed, input, saving, error, announcement, completedOpen,
  onInput, onAdd, onToggle, onRemove, onToggleCompleted, inputRef, completedRef,
}: ChecklistViewProps) {
  const completedId = useId();
  const total = pending.length + completed.length;
  const renderTask = (task: ChecklistTask) => (
    <TaskRow key={task.id} task={task} saving={saving} onToggle={onToggle} onRemove={onRemove} />
  );

  return (
    <Card
      as="section"
      className={styles.card}
      heading="오늘 할 일"
      actions={total > 0 ? (pending.length === 0 ? "모두 끝냈어요" : `${pending.length}개 남음`) : undefined}
    >
      <form className={styles.addTask} onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
        <Field label="새 할 일" hideLabel className={styles.addField}>
          <input
            ref={inputRef}
            placeholder="할 일을 입력하고 Enter"
            value={input}
            onChange={(e) => onInput(e.target.value)}
          />
        </Field>
        <IconButton type="submit" aria-label="할 일 추가" disabled={saving || !input.trim()}>
          <Icon name="plus" size={18} />
        </IconButton>
      </form>
      <p className={accessibility.visuallyHidden} role="status">{announcement}</p>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {total === 0 && (
        <EmptyState
          compact
          title="오늘 할 일이 비어 있어요"
          description="위 칸에 적고 Enter 를 눌러 추가해요."
        />
      )}
      {pending.length > 0 && <ul className={styles.tasks}>{pending.map(renderTask)}</ul>}
      {completed.length > 0 && (
        <div className={styles.completed}>
          <button
            ref={completedRef}
            type="button"
            className={styles.fold}
            aria-expanded={completedOpen}
            aria-controls={completedOpen ? completedId : undefined}
            onClick={onToggleCompleted}
          >
            <Icon name="check" size={16} />
            <span className={styles.foldLabel}>완료 {completed.length}개</span>
            <Icon name={completedOpen ? "chevronUp" : "chevronDown"} size={16} />
          </button>
          {completedOpen && (
            <ul id={completedId} aria-label="완료한 일" className={styles.tasks}>{completed.map(renderTask)}</ul>
          )}
        </div>
      )}
    </Card>
  );
}

function TaskRow({ task, saving, onToggle, onRemove }: {
  task: ChecklistTask;
  saving: boolean;
  onToggle: (task: ChecklistTask) => void;
  onRemove: (task: ChecklistTask) => void;
}) {
  return (
    <li id={`todo-${task.id}`} tabIndex={-1} className={cx(styles.task, task.done && styles.done)}>
      <Checkbox
        className={styles.taskMain}
        checked={task.done}
        // disabled 로 막으면 저장하는 동안 포커스를 잃는다.
        aria-disabled={saving || undefined}
        onChange={() => onToggle(task)}
        label={
          <>
            <span className={styles.taskLabel}>{task.text}</span>
            {task.time && <span className={styles.taskMeta}>{task.time}</span>}
          </>
        }
      />
      <IconButton
        size="sm"
        variant="ghost"
        className={styles.taskDel}
        aria-label={`"${task.text}" 삭제`}
        aria-disabled={saving || undefined}
        onClick={() => onRemove(task)}
      >
        <Icon name="trash" size={16} />
      </IconButton>
    </li>
  );
}
