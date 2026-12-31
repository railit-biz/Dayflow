import type { HTMLAttributes } from "react";
import { cx } from "./cx";
import styles from "./Kbd.module.css";

export type KbdProps = HTMLAttributes<HTMLElement>;

/** 키보드 키 하나. ⌘ 와 Ctrl 을 가르는 글자는 useShortcutLabel 이 정한다. */
export function Kbd({ className, ...rest }: KbdProps) {
  return <kbd {...rest} className={cx(styles.kbd, className)} />;
}
