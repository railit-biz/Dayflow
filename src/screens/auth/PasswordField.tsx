import type { ComponentPropsWithoutRef } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { AuthField } from "@/screens/auth/AuthField";
import { PasswordStrength } from "@/screens/auth/PasswordStrength";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./PasswordField.module.css";

interface PasswordFieldProps extends Omit<ComponentPropsWithoutRef<"input">, "type" | "size" | "value"> {
  t: AuthText;
  label: string;
  value: string;
  error?: string | null;
  /** 지금 비밀번호가 글자로 보이는 상태 */
  shown: boolean;
  /** 있으면 보기·숨기기 버튼을 둔다 */
  onToggle?: () => void;
  /** 새로 정하는 칸이면 아래에 강도를 보여 준다 */
  strength?: boolean;
}

export function PasswordField({ t, shown, onToggle, strength = false, ...input }: PasswordFieldProps) {
  const toggleLabel = shown ? t.hidePwd : t.showPwd;
  return (
    <div>
      <AuthField
        {...input}
        type={shown ? "text" : "password"}
        rightSlot={onToggle && (
          <IconButton size="sm" variant="ghost" className={styles.toggle} onClick={onToggle} aria-label={toggleLabel} title={toggleLabel}>
            <Icon name={shown ? "eye" : "eyeOff"} size={18} />
          </IconButton>
        )}
      />
      {strength && <PasswordStrength pwd={input.value} t={t} />}
    </div>
  );
}
