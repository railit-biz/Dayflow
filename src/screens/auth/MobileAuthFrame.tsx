import type { ReactNode } from "react";
import { Brand } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./MobileAuth.module.css";

/** 로그인·가입의 틀: 로고와 내용. */
export const MobileAuthFrame = ({ centered = false, children }: { centered?: boolean; children: ReactNode }) => (
  <div className={styles.screen}>
    <Brand href="/" className={styles.brand} />
    <div className={cx(styles.content, centered && styles.centered)}>{children}</div>
  </div>
);

/** 비밀번호 재설정의 틀: 뒤로 버튼과 진행 점. */
export const MobileRecoveryFrame = ({ t, step, backLabel, onBack, children }: {
  t: AuthText;
  /** 0 이메일 · 1 메일 확인 · 2 새 비밀번호 */
  step: 0 | 1 | 2;
  backLabel: string;
  /** 없으면 뒤로 버튼을 숨긴다 */
  onBack?: () => void;
  children: ReactNode;
}) => (
  <div className={styles.screen}>
    <div className={styles.head}>
      {onBack && (
        <IconButton variant="ghost" onClick={onBack} aria-label={backLabel}><Icon name="chevronLeft" size={22} /></IconButton>
      )}
      <div className={styles.progress} role="img" aria-label={t.fpProgress(step + 1, 3)}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cx(styles.dot, i < step && styles.passed, i === step && styles.current)} />
        ))}
      </div>
    </div>
    <div className={cx(styles.content, styles.steps)}>{children}</div>
  </div>
);
