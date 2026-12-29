import { BrandMark } from "@/screens/auth/BrandMark";
import { BrandPanel } from "@/screens/auth/PcBrandPanel";
import styles from "./AuthSkeleton.module.css";

/**
 * JS 를 받아 폼을 그리기 전까지 보여 주는 로고와 폼 뼈대.
 * 서버와 첫 클라이언트 렌더가 같아야 해서 PC·모바일은 CSS 로만 나눈다.
 */
export function AuthSkeleton({ recovery = false }: { recovery?: boolean }) {
  return (
    <div className={styles.screen} role="status">
      <span className={styles.srOnly}>불러오는 중이에요</span>
      <div className={styles.brand} aria-hidden="true">
        {recovery ? (
          <div className={styles.recovery}>
            <BrandMark size={32} dark />
          </div>
        ) : (
          <BrandPanel />
        )}
      </div>
      <div className={styles.formPanel} aria-hidden="true">
        <div className={styles.form}>
          <div className={styles.logo}>
            <BrandMark size={32} />
          </div>
          <span className={`${styles.bone} ${styles.title}`} />
          <span className={`${styles.bone} ${styles.field}`} />
          <span className={`${styles.bone} ${styles.field}`} />
          <span className={`${styles.bone} ${styles.field}`} />
        </div>
      </div>
    </div>
  );
}
