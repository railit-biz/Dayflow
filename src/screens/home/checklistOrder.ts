import type { ChecklistTask } from "@/types";

/** 미완료는 입력한 순서, 완료는 먼저 끝낸 순서로 나눈다. */
export function splitTasks(tasks: readonly ChecklistTask[]) {
  const pending = tasks.filter((t) => !t.done);
  const completed = tasks
    .filter((t) => t.done)
    .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""));
  return { pending, completed };
}

/** 목록에서 항목이 빠진 뒤 포커스를 받을 항목. 다음 항목이 없으면 앞 항목, 혼자였으면 undefined. */
export function neighborTask(
  list: readonly ChecklistTask[],
  id: ChecklistTask["id"],
): ChecklistTask | undefined {
  const index = list.findIndex((t) => t.id === id);
  return index < 0 ? undefined : (list[index + 1] ?? list[index - 1]);
}

/** 주소의 #todo-… 가 가리키는 항목. 통합 검색에서 할 일을 고르면 이 주소로 온다. */
export function taskInHash(hash: string, tasks: readonly ChecklistTask[]): ChecklistTask | undefined {
  return tasks.find((t) => hash === `#${encodeURIComponent(`todo-${t.id}`)}`);
}
