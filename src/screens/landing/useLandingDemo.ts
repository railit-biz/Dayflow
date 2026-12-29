import { useState } from "react";
import { addTodo, DEMO_MEMO, DEMO_TODOS, removeTodo, toggleTodo, type DemoTab } from "./demo";

/** 체험 영역의 상태. 탭을 오가도 적은 내용이 남고, 새로고침하면 처음으로 돌아간다. */
export function useLandingDemo() {
  const [tab, setTab] = useState<DemoTab>("todo");
  const [todos, setTodos] = useState(DEMO_TODOS);
  const [draft, setDraft] = useState("");
  const [memo, setMemo] = useState(DEMO_MEMO);

  return {
    tab,
    setTab,
    todo: {
      items: todos,
      draft,
      onDraft: setDraft,
      onAdd: () => {
        if (!draft.trim()) return;
        setTodos((items) => addTodo(items, draft));
        setDraft("");
      },
      onToggle: (id: number) => setTodos((items) => toggleTodo(items, id)),
      onRemove: (id: number) => setTodos((items) => removeTodo(items, id)),
    },
    memo: { text: memo, onChange: setMemo },
  };
}
