import type { ComponentPropsWithRef } from "react";
import { cx } from "./cx";
import styles from "./Switch.module.css";

// 켜고 끄는 스위치. 누르면 바로 저장되는 설정에만 쓴다(저장 버튼이 있는 폼은 체크박스).
// 이름은 aria-label, aria-labelledby, 또는 <label htmlFor={id}> 중 하나로 꼭 준다.
// 행의 글자를 눌러도 켜지게 하려면 label htmlFor 를 쓴다.

interface SwitchOwnProps {
  checked: boolean;
  onChange?: (next: boolean) => void;
}

export type SwitchProps = SwitchOwnProps &
  Omit<ComponentPropsWithRef<"button">, keyof SwitchOwnProps | "type" | "role" | "aria-checked" | "children">;

export function Switch({ checked, onChange, className, onClick, ...rest }: SwitchProps) {
  return (
    <button
      {...rest}
      type="button"
      role="switch"
      aria-checked={checked}
      className={cx(styles.switch, className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onChange?.(!checked);
      }}
    />
  );
}
