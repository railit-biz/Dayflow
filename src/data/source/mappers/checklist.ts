// ============================================================
// checklist mapper — ChecklistTask ↔ public.checklist_items
// ============================================================

import type { ChecklistTask } from "@/types";
import type { TablesInsert, Tables } from "@/data/source/db.types";
import { toLocalHm } from "@/lib/date";

type Row = Tables<"checklist_items">;
type Insert = TablesInsert<"checklist_items">;

/** 다른 카드와 같은 24시간 "HH:MM". 값이 없거나 잘못되면 비운다. */
function dueTime(due_at: string | null): string | undefined {
  if (!due_at) return undefined;
  const d = new Date(due_at);
  return isNaN(d.getTime()) ? undefined : toLocalHm(d);
}

export function toDomain(row: Row): ChecklistTask {
  return {
    id: row.id,
    text: row.content,
    done: row.done,
    time: dueTime(row.due_at),
    completedAt: row.completed_at ?? undefined,
  };
}

export function toRow(input: Partial<ChecklistTask>, userId: string): Insert {
  return {
    id: typeof input.id === "string" ? input.id : undefined,
    user_id: userId,
    content: input.text ?? "",
    done: input.done ?? false,
    completed_at: input.completedAt ?? null,
    // due_at은 도메인 time(HH:MM, 날짜 없음)에서 역변환 어려움 — 입력은 별도 시간 picker로 처리 예정
  };
}
