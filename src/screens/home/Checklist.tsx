"use client";

import { Fragment, useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { Card, EmptyState, Field, IconButton } from "@/components/ui";
import { useChecklist } from "@/data/checklist";
import { DELETE_FAILED, SAVE_FAILED } from "@/hooks/useFormAction";
import type { ChecklistTask } from "@/types";
import { neighborTask, splitTasks } from "./checklistOrder";
import styles from "./Checklist.module.css";

export interface ChecklistProps {
  /** 바깥 Card 에 합쳐지는 className (그리드 배치용) */
  className?: string;
}

/**
 * 홈 "오늘 할 일" 압축 카드 — 추가·완료 토글·삭제.
 * 개수 제한은 두지 않는다. 모바일 홈과 데이터 계층에는 제한이 없어서, PC 에만 상한을 두면
 * 이미 있는 할 일이 상한보다 많을 때 머리의 "N개 남음" 과 "최대 N개" 안내가 어긋났다.
 */
export function Checklist({ className }: ChecklistProps) {
  const { data: tasks, upsert, remove } = useChecklist();
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const writing = useRef(false);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const run = async (work: () => Promise<unknown>, failure: string, onSuccess?: () => void) => {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError("");
    setAnnouncement("");
    try {
      await work();
      onSuccess?.();
    } catch {
      setError(failure);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  };

  const { pending, completed } = useMemo(() => splitTasks(tasks), [tasks]);
  const ordered = [...pending, ...completed];

  const rowOf = (t: ChecklistTask) =>
    listRef.current?.querySelector<HTMLElement>(`[id="todo-${t.id}"]`) ?? null;

  /**
   * 항목이 옮겨지거나 사라진 뒤의 포커스를 정한다. 그 항목에 있던 포커스만 옮기고,
   * 저장하는 사이 사용자가 다른 곳으로 갔으면 건드리지 않는다.
   */
  const keepFocus = (t: ChecklistTask, next: ChecklistTask | undefined) => {
    const row = rowOf(t);
    if (!row?.contains(document.activeElement)) return undefined;
    return () => {
      const active = document.activeElement;
      if (active && active !== document.body && !row.contains(active)) return;
      const target = (next && rowOf(next)?.querySelector("input")) ?? inputRef.current;
      target?.focus();
    };
  };

  const toggle = (t: ChecklistTask) => {
    const nextDone = !t.done;
    // 끝낸 항목은 아래로 내려가므로 다음 할 일로 간다. 되돌린 항목과 마지막 할 일은 그 자리에 둔다.
    const next = nextDone ? (neighborTask(pending, t.id) ?? t) : t;
    const focusNext = keepFocus(t, next);
    void run(() => upsert({
      ...t,
      done: nextDone,
      completedAt: nextDone ? new Date().toISOString() : undefined,
    }), SAVE_FAILED, () => {
      setAnnouncement(nextDone ? `"${t.text}" 끝냈어요` : `"${t.text}" 다시 할 일로 옮겼어요`);
      focusNext?.();
    });
  };

  const del = (t: ChecklistTask) => {
    const focusNext = keepFocus(t, neighborTask(ordered, t.id));
    void run(() => remove(t.id), DELETE_FAILED, () => {
      setAnnouncement(`"${t.text}" 삭제했어요`);
      focusNext?.();
    });
  };

  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    const form = e.currentTarget;
    void run(async () => {
      await upsert({ text, done: false, time: "지금" });
      setInput((current) => current.trim() === text ? "" : current);
    }, SAVE_FAILED, () => {
      // 추가 버튼으로 저장하면 버튼이 비활성이 되므로 이어서 적을 수 있게 입력으로 돌려준다.
      const active = document.activeElement;
      if (!active || active === document.body || form.contains(active)) inputRef.current?.focus();
    });
  };

  const renderTask = (t: ChecklistTask) => (
    <li id={`todo-${t.id}`} tabIndex={-1} className={t.done ? `${styles.task} ${styles.done}` : styles.task}>
      <label className={styles.taskMain}>
        <input
          type="checkbox"
          className={styles.check}
          checked={t.done}
          aria-disabled={saving || undefined}
          onChange={() => toggle(t)}
        />
        <span className={styles.taskLabel}>{t.text}</span>
        {t.time && <span className={styles.taskMeta}>{t.time}</span>}
      </label>
      <IconButton
        size="sm"
        variant="ghost"
        className={styles.taskDel}
        aria-label={`"${t.text}" 삭제`}
        aria-disabled={saving || undefined}
        onClick={() => del(t)}
      >
        <Icon name="trash" size={16} />
      </IconButton>
    </li>
  );

  return (
    <Card
      as="section"
      padding="sm"
      className={className ? `${styles.card} ${className}` : styles.card}
      heading="오늘 할 일"
      actions={
        tasks.length > 0 ? (
          <span className={styles.count}>
            {pending.length === 0 ? "모두 끝냈어요" : `${pending.length}개 남음`}
          </span>
        ) : undefined
      }
    >
      <form className={styles.addTask} onSubmit={add}>
        <Field label="새 할 일" hideLabel className={styles.addField}>
          <input
            ref={inputRef}
            placeholder="할 일을 입력하고 Enter"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </Field>
        <IconButton
          type="submit"
          aria-label="할 일 추가"
          disabled={saving || !input.trim()}
        >
          <Icon name="plus" size={18} />
        </IconButton>
      </form>
      <p className={styles.srOnly} role="status">{announcement}</p>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {tasks.length === 0 ? (
        <EmptyState
          compact
          title="오늘 할 일이 비어 있어요"
          description="위 칸에 적고 Enter 를 눌러 추가해요."
        />
      ) : (
        <ul ref={listRef} className={styles.tasks}>
          {/* 한 배열로 그려야 완료로 옮겨 갈 때 행이 새로 만들어지지 않고 포커스가 남는다. */}
          {ordered.map((t, i) => (
            <Fragment key={t.id}>
              {i === pending.length && i > 0 && (
                <li className={styles.divider} aria-hidden="true">
                  완료 {completed.length}
                </li>
              )}
              {renderTask(t)}
            </Fragment>
          ))}
        </ul>
      )}
    </Card>
  );
}
