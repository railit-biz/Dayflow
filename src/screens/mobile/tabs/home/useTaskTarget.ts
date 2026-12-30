import { useEffect, useState } from "react";
import { showToast } from "@/screens/mobile/shared/Toast";
import type { ChecklistTask } from "@/types";

/** 표시를 얼마나 보여 줄지 */
const SHOW_MS = 2000;

/** 검색에서 고른 할 일. 같은 것을 다시 골라도 새 요청이 되도록 객체로 넘긴다. */
export interface TaskTarget {
  id: ChecklistTask["id"];
}

/** 검색에서 고른 할 일까지 홈을 스크롤하고 잠깐 표시한다. 표시할 할 일의 id 를 돌려준다. */
export function useTaskTarget(target: TaskTarget | null, onTaken: () => void) {
  const [found, setFound] = useState<TaskTarget | null>(null);

  // 요청을 받아 두고 비운다. 다른 탭에 갔다 와도 다시 스크롤하지 않는다.
  useEffect(() => {
    if (!target) return;
    setFound(target);
    onTaken();
  }, [target, onTaken]);

  useEffect(() => {
    if (!found) return undefined;
    const row = document.getElementById(`m-todo-${found.id}`);
    if (row) {
      row.scrollIntoView({ block: "center" });
      row.focus({ preventScroll: true });
    } else {
      showToast("할 일 위젯을 숨겨 두었어요. 홈 위젯 편집에서 켤 수 있어요");
    }
    const timer = window.setTimeout(() => setFound(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [found]);

  return found?.id;
}
