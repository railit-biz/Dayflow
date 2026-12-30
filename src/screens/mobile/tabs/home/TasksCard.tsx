import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Card, Checkbox, IconButton, RowList } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { neighborTask } from "@/screens/home/checklistOrder";
import { keepFocus } from "@/screens/home/keepFocus";
import { SwipeRow } from "@/screens/mobile/shared/SwipeRow";
import type { ChecklistTask } from "@/types";
import styles from "../Home.module.css";

export interface TasksCardProps {
  pending: readonly ChecklistTask[];
  completed: readonly ChecklistTask[];
  draft: string;
  adding: boolean;
  /** 화면 낭독기에 알릴 말. 끝낸 일은 접힌 목록으로 옮겨 가 눈으로만 보인다. */
  announcement: string;
  onDraft: (text: string) => void;
  onAdd: () => Promise<void>;
  onToggle: (task: ChecklistTask) => Promise<boolean>;
  onRemove: (task: ChecklistTask) => Promise<void>;
  /** 검색에서 찾아온 할 일. 잠깐 색을 칠하고, 끝낸 일이면 완료 목록을 펼친다. */
  foundId?: ChecklistTask["id"];
  /** 완료 목록을 펼친 채로 시작할지. 펼친 상태는 저장하지 않는다. */
  initialOpen?: boolean;
}

export function TasksCard({
  pending, completed, draft, adding, announcement, onDraft, onAdd, onToggle, onRemove, foundId, initialOpen = false,
}: TasksCardProps) {
  const total = pending.length + completed.length;
  const [open, setOpen] = useState(initialOpen);
  if (!open && foundId !== undefined && completed.some((task) => task.id === foundId)) setOpen(true);
  const list = useRef<HTMLDivElement>(null);
  const doneToggle = useRef<HTMLButtonElement>(null);

  const rowOf = (task: ChecklistTask) =>
    list.current?.querySelector<HTMLElement>(`[id="m-todo-${task.id}"]`) ?? null;

  // 끝낸 일은 접힌 목록으로 사라진다. 거기 있던 포커스는 다음 할 일, 없으면 완료 줄로 보낸다.
  const toggle = async (task: ChecklistTask) => {
    const next = task.done ? task : neighborTask(pending, task.id);
    let saved = true;
    const restore = keepFocus(rowOf(task), () => {
      const target = saved ? next : task;
      return (target && rowOf(target)?.querySelector("input")) ?? doneToggle.current;
    });
    saved = await onToggle(task);
    restore?.();
  };

  const row = (task: ChecklistTask) => (
    <li key={task.id} id={`m-todo-${task.id}`} tabIndex={-1} className={styles.todoRow}>
      <SwipeRow
        name={task.text}
        actions={[{
          label: "삭제",
          color: "delete",
          icon: "trash",
          confirm: `이 할 일을 삭제할까요?\n${task.text}`,
          onClick: () => onRemove(task),
        }]}
      >
        <Checkbox
          className={cx(styles.todo, task.id === foundId && styles.todoFound)}
          checked={task.done}
          onChange={() => void toggle(task)}
          label={
            <>
              <span className={cx(styles.todoText, task.done && styles.todoDone)}>{task.text}</span>
              {/* 예전에 직접 추가한 할 일에는 시각 대신 "지금"이 저장돼 있다 */}
              {task.time && task.time !== "지금" && <span className={styles.todoTime}>{task.time}</span>}
            </>
          }
        />
      </SwipeRow>
    </li>
  );

  return (
    <Card
      as="section"
      padding="sm"
      heading="오늘 할 일"
      touchHead
      className={styles.card}
      actions={total > 0 ? <span>{completed.length} / {total}</span> : undefined}
    >
      <div ref={list}>
        <p className={styles.srOnly} role="status">{announcement}</p>
        <RowList className={styles.rows}>
          {pending.map(row)}
          <li>
            <form
              className={styles.todoAdd}
              onSubmit={(event) => {
                event.preventDefault();
                void onAdd();
              }}
            >
              <label htmlFor="m-todo-new" className={styles.srOnly}>새 할 일</label>
              <input
                id="m-todo-new"
                className={styles.todoInput}
                value={draft}
                onChange={(event) => onDraft(event.target.value)}
                placeholder="할 일 추가하기"
                enterKeyHint="done"
              />
              <IconButton aria-label="할 일 추가" type="submit" variant="ghost" disabled={adding || !draft.trim()}>
                <Icon name="plus" size={18} />
              </IconButton>
            </form>
          </li>
          {completed.length > 0 && (
            <li>
              <button
                ref={doneToggle}
                type="button"
                className={styles.doneToggle}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                완료 {completed.length}개
                <Icon name={open ? "chevronUp" : "chevronDown"} size={16} />
              </button>
            </li>
          )}
          {open && completed.map(row)}
        </RowList>
      </div>
    </Card>
  );
}
