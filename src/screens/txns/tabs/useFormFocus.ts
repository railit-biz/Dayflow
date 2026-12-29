import { useEffect, useRef } from "react";

/**
 * 목록과 폼이 나뉜 탭의 포커스. 수정을 시작하면 폼 첫 칸으로, 취소하거나 저장하면 누른 수정 버튼으로,
 * 새로 추가하거나 지우면 목록 제목으로 옮긴다. 저장하는 동안 버튼이 비활성화돼도 자리를 잃지 않는다.
 */
export function useFormFocus(editingId?: string) {
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const returnTo = useRef<string>(undefined);

  useEffect(() => {
    if (editingId) field.current?.focus();
    else if (returnTo.current) triggers.current.get(returnTo.current)?.focus();
    returnTo.current = undefined;
  }, [editingId]);

  return {
    heading,
    /** 수정할 때 처음 고칠 칸 */
    field,
    /** 줄마다 있는 수정 버튼을 기억한다. */
    trigger: (id: string) => (button: HTMLButtonElement | null) => {
      if (button) triggers.current.set(id, button);
      else triggers.current.delete(id);
    },
    cancel: (reset: () => void) => {
      returnTo.current = editingId;
      reset();
    },
    submit: async (save: () => Promise<boolean>) => {
      // 저장이 끝나면서 수정 상태가 풀리므로 돌아갈 자리를 먼저 적어 둔다.
      returnTo.current = editingId;
      if (await save()) {
        if (!editingId) heading.current?.focus();
      } else {
        returnTo.current = undefined;
        const invalid = field.current?.form?.querySelector<HTMLElement>('[aria-invalid="true"]');
        (invalid ?? field.current)?.focus();
      }
    },
    remove: async (run: () => Promise<boolean>) => {
      if (await run()) heading.current?.focus();
    },
  };
}

export type FormFocus = ReturnType<typeof useFormFocus>;
