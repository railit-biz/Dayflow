import { cx } from "@/components/ui/cx";
import { pwdScore } from "@/screens/auth/pwdScore";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./PasswordStrength.module.css";

const TONES = [styles.weak, styles.weak, styles.mid, styles.strong];

// 비밀번호 입력칸 아래 강도 막대 (가입·재설정 공용). 비어 있으면 그리지 않는다.
export const PasswordStrength = ({ pwd, t }: { pwd: string; t: AuthText }) => {
  if (!pwd) return null;
  const score = pwdScore(pwd);
  return (
    <div className={cx(styles.strength, TONES[score])}>
      <div className={styles.bars} aria-hidden="true">
        {[0, 1, 2].map((i) => <span key={i} className={cx(styles.bar, i < score && styles.filled)} />)}
      </div>
      <span className={styles.label}>{[t.pwdWeak, t.pwdWeak, t.pwdMid, t.pwdStrong][score]}</span>
    </div>
  );
};
