import accessibility from "@/components/ui/visuallyHidden.module.css";
import { cx } from "@/components/ui/cx";
import { useId, type ReactNode } from "react";
import styles from "./AgreeCheck.module.css";

// 가입 동의 체크박스 — 실제 <input type="checkbox"> (키보드·스크린리더 그대로 동작).
export const AgreeCheck = ({
  checked,
  onChange,
  children,
  name,
  error,
  disabled,
  requiredLabel,
  note,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
  name?: string;
  /** 필수인데 체크하지 않고 제출했을 때 보여 줄 문구 */
  error?: string | null;
  /** 있으면 필수 표시(*)와 함께 스크린리더용 문구로 쓴다 */
  requiredLabel?: string;
  /** 동의 줄 아래 안내 */
  note?: ReactNode;
}) => {
  const errorId = useId();
  return (
    <div className={styles.box}>
      <label className={cx(styles.label, error && styles.invalid)}>
        <input
          type="checkbox"
          className={styles.check}
          name={name}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          required={!!requiredLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <span>
          {children}{" "}
          {requiredLabel && (
            <span className={styles.required}>
              <span aria-hidden="true">*</span>
              <span className={accessibility.visuallyHidden}>
                ({requiredLabel})
              </span>
            </span>
          )}
        </span>
      </label>
      {/* label 안에 넣으면 체크박스 이름이 길어져서 밖에 둔다 */}
      {error && <p id={errorId} role="alert" className={styles.error}>{error}</p>}
      {note && <div className={styles.note}>{note}</div>}
    </div>
  );
};
