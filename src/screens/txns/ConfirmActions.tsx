import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui";
import styles from "./LedgerTools.module.css";

/**
 * 버튼을 확인 묶음으로 바꿀 때 포커스가 사라지지 않게 한다. 열면 취소 버튼으로(Enter 를 잇따라 눌러
 * 지우는 일을 막는다), 취소하면 처음 누른 버튼으로 옮긴다.
 */
export function useConfirmFocus() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);

  useEffect(() => {
    if (open) cancel.current?.focus();
    else if (returning.current) trigger.current?.focus();
    returning.current = false;
  }, [open]);

  return {
    open, trigger, cancel,
    ask: () => setOpen(true),
    dismiss: () => { returning.current = true; setOpen(false); },
    close: () => setOpen(false),
  };
}

interface ConfirmActionsProps {
  /** 항목 이름. 같은 버튼이 여러 줄에 있어도 무엇을 바꾸는지 읽힌다. */
  name: string;
  label: string;
  variant?: ButtonProps["variant"];
  busy: boolean;
  /** 확인 묶음에서 취소 앞에 보여 줄 안내 */
  note?: string;
  /** 확인 묶음을 열 때 다른 편집 상태를 정리한다. */
  onOpen?: () => void;
  /** 확인 버튼들 */
  confirm: ReactNode;
  /** 평소에 함께 보이는 버튼 */
  children?: ReactNode;
}

export function ConfirmActions({ name, label, variant, busy, note, onOpen, confirm, children }: ConfirmActionsProps) {
  const { open, trigger, cancel, ask, dismiss } = useConfirmFocus();
  if (open) {
    return (
      <div role="group" aria-label={`${name} ${label} 확인`} className={styles.actions}>
        {note && <span>{note}</span>}
        <Button ref={cancel} size="sm" disabled={busy} onClick={dismiss}>취소</Button>
        {confirm}
      </div>
    );
  }
  return (
    <div className={styles.actions}>
      {children}
      <Button ref={trigger} size="sm" variant={variant} disabled={busy} aria-label={`${name} ${label}`}
        onClick={() => { onOpen?.(); ask(); }}>{label}</Button>
    </div>
  );
}
