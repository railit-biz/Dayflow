import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Checkbox.module.css";

// 진짜 체크박스 + 글자 한 줄. 줄 전체(최소 44px)를 눌러 켜고 끈다.
// 저장 버튼이 있는 폼의 선택과 할 일 목록에 쓴다. 바로 저장되는 설정은 Switch.

interface CheckboxOwnProps {
  /** 체크박스 이름이자 옆에 보이는 글자 */
  label: ReactNode;
  /** 바깥 줄 className */
  className?: string;
}

export type CheckboxProps = CheckboxOwnProps &
  Omit<ComponentPropsWithRef<"input">, keyof CheckboxOwnProps | "type">;

export function Checkbox({ label, className, id, ...input }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cx(styles.row, className)}>
      <input {...input} id={inputId} type="checkbox" className={styles.box} />
      <label htmlFor={inputId} className={styles.label}>{label}</label>
    </div>
  );
}
