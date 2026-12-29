import { Brand } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./PcRecoveryPanel.module.css";

/** 비밀번호 재설정 화면 왼쪽. step 은 0(이메일 입력)부터 3(완료)까지. */
export const RecoveryPanel = ({ t, step }: { t: AuthText; step: number }) => (
  <section className={styles.panel} data-theme="dark" aria-label={t.fpPanelLabel}>
    <Brand href="/" />
    <div className={styles.intro}>
      <p className={styles.eyebrow}>{t.fpEyebrow}</p>
      <h2 className={styles.title}>{t.fpPanelTitle}</h2>
      <p className={styles.sub}>{t.fpPanelSub}</p>
    </div>
    <ol className={styles.steps}>
      {t.fpSteps.map((label, i) => (
        <li
          key={label}
          aria-current={i === step ? "step" : undefined}
          className={cx(styles.step, i < step && styles.done, i === step && styles.current)}
        >
          <span className={styles.number} aria-hidden="true">
            {i < step ? <Icon name="check" size={16} /> : i + 1}
          </span>
          <span>
            {label}
            {i < step && <span className={accessibility.visuallyHidden}> {t.fpStepDone}</span>}
          </span>
        </li>
      ))}
    </ol>
    <div className={styles.security}>
      <Icon name="clock" size={20} />
      <div>
        <b>{t.fpSecurityTitle}</b>
        <p>{t.fpSecurityTip}</p>
      </div>
    </div>
  </section>
);
