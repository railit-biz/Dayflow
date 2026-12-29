import accessibility from "@/components/ui/visuallyHidden.module.css";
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
}) => {
  const errorId = useId();
  return (
    <div>
      <label
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 10,
          cursor: "pointer",
          fontSize: 13,
          color: error ? "var(--alert)" : "var(--ink-2)",
          lineHeight: 1.5,
        }}
      >
        <input
          type="checkbox"
          name={name}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          required={!!requiredLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          style={{
            width: 18,
            height: 18,
            margin: "1px 0 0",
            flexShrink: 0,
            accentColor: "var(--ink)",
          }}
        />
        <span>
          {children}{" "}
          {requiredLabel && (
            <span style={{ color: "var(--alert)" }}>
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
    </div>
  );
};
