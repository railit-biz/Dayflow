import { Brand } from "@/components/Brand";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { BrandPanel } from "@/screens/auth/PcBrandPanel";
import { RecoveryPanel } from "@/screens/auth/PcRecoveryPanel";
import styles from "./AuthSkeleton.module.css";

/**
 * JS 를 받아 폼을 그리기 전까지 보여 주는 소개 칸과 폼 뼈대.
 * 서버와 첫 클라이언트 렌더가 같아야 해서 PC·모바일은 CSS 로만 나눈다.
 * 소개 칸은 곧 진짜 칸으로 바뀌므로 inert 로 두어 링크에 포커스가 가지 않게 한다.
 */
export function AuthSkeleton({ recoveryStep }: { /** 비밀번호 재설정 화면이면 처음 보여 줄 단계 */ recoveryStep?: number }) {
  const recovery = recoveryStep !== undefined;
  const t = AUTH_TEXT.ko;
  return (
    <div className={styles.screen} role="status">
      <span className={accessibility.visuallyHidden}>불러오는 중이에요</span>
      <div className={styles.panel} aria-hidden="true" inert>
        {recovery ? <RecoveryPanel t={t} step={recoveryStep} /> : <BrandPanel t={t} />}
      </div>
      <div className={styles.formPanel} aria-hidden="true">
        <div className={styles.form}>
          {recovery ? <span className={styles.head} /> : <div className={styles.logo}><Brand /></div>}
          <span className={cx(styles.bone, styles.title)} />
          {!recovery && <span className={cx(styles.bone, styles.button)} />}
          {!recovery && <span className={cx(styles.bone, styles.field)} />}
          <span className={cx(styles.bone, styles.field)} />
          <span className={cx(styles.bone, styles.button)} />
        </div>
      </div>
    </div>
  );
}
