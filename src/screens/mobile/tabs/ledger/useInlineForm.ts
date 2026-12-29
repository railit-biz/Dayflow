import { useEffect, useRef, useState } from "react";
import { useFormFocus } from "@/screens/txns/tabs/useFormFocus";

/**
 * 추가 폼은 버튼 뒤에 접어 두고 수정 폼은 그 항목 안에서 여는 목록의 상태와 포커스.
 * 한 번에 폼 하나만 연다. 열면 첫 칸으로, 닫으면 누른 버튼으로, 추가하거나 지우면 제목으로 옮긴다.
 */
export function useInlineForm(editingId: string | undefined, reset: () => void) {
  const { field, submit, cancel, ...focus } = useFormFocus(editingId);
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);

  useEffect(() => {
    if (adding) field.current?.focus();
    else if (returning.current) addButton.current?.focus();
    returning.current = false;
  }, [adding, field]);

  return {
    ...focus, field, addButton, adding,
    openAdd: () => { if (editingId) reset(); setAdding(true); },
    openEdit: (edit: () => void) => { setAdding(false); edit(); },
    cancel: () => {
      if (editingId) { cancel(reset); return; }
      returning.current = true;
      setAdding(false);
      reset();
    },
    /** 다시 불러오면서 수정 폼이 닫히면 누른 수정 버튼으로 돌아간다. */
    retry: cancel,
    submit: (save: () => Promise<boolean>) => submit(async () => {
      const saved = await save();
      if (saved) setAdding(false);
      return saved;
    }),
  };
}

export type InlineForm = ReturnType<typeof useInlineForm>;
