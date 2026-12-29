import type { ReactNode } from "react";
import styles from "./layout.module.css";

// 인증 화면의 본문 영역(main). 폼 앞에 건너뛸 메뉴가 없어 본문 바로가기는 두지 않는다.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className={styles.main}>{children}</main>;
}
