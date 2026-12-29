import { useMemo, useState } from "react";
import { useSavingsGoals } from "@/data/useSavingsGoals";
import { FREE_GOALS, goalRows, type SavingsGoal } from "@/lib/savings";
import { EMPTY_GOAL, goalDraft, parseGoal, type GoalDraft } from "./ledgerForm";

/** 저축 목표 목록과 추가·수정·삭제. */
export function useGoalForm() {
  const { goals, busy, error, save, today, pro } = useSavingsGoals();
  const [editing, setEditing] = useState<SavingsGoal>();
  const [values, setValues] = useState<GoalDraft>(EMPTY_GOAL);
  const [message, setMessage] = useState("");
  const rows = useMemo(() => goalRows(goals, today, pro), [goals, today, pro]);
  // 새 목표를 적던 중이면 그 값은 남긴다. 다른 목표를 지우거나 다시 불러와도 입력이 사라지지 않는다.
  const reset = () => {
    if (editing) setValues(EMPTY_GOAL);
    setEditing(undefined);
    setMessage("");
  };

  return {
    rows, values, editing, message, busy, error, pro,
    full: !pro && goals.length >= FREE_GOALS,
    // 기한이 지난 목표도 모은 금액이나 이름만 고쳐 저장할 수 있게 원래 목표일까지는 허용한다.
    minDeadline: editing && editing.deadline < today ? editing.deadline : today,
    set: (field: keyof GoalDraft, value: string) => setValues((current) => ({ ...current, [field]: value })),
    reset,
    edit: (goal: SavingsGoal) => { setEditing(goal); setValues(goalDraft(goal)); setMessage(""); },
    retry: async () => { if (await save()) reset(); },
    submit: async () => {
      const parsed = parseGoal(values);
      if ("error" in parsed) { setMessage(parsed.error); return false; }
      const saved = await save({ goal: editing, values: parsed.values });
      if (saved) { reset(); setValues(EMPTY_GOAL); }
      return saved;
    },
    remove: async (goal: SavingsGoal) => {
      const removed = await save({ goal });
      if (removed) reset();
      return removed;
    },
  };
}

export type GoalForm = ReturnType<typeof useGoalForm>;
