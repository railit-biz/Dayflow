import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import styles from "@/screens/mobile/mobile.module.css";

export interface SubHeaderProps {
  /** 화면 제목 (h1). 화면 안에 h1 을 또 두지 않는다. */
  title: ReactNode;
  onBack: () => void;
  /** 오른쪽 버튼 */
  action?: ReactNode;
  /** 제목 아래 설명 한두 줄 */
  description?: ReactNode;
}

/** 스택 화면 머리줄 — 뒤로 버튼 + 제목(h1) + 오른쪽 액션. */
export const SubHeader = ({ title, onBack, action, description }: SubHeaderProps) => (
  <header className={styles.dfmSubHead}>
    <div className={styles.dfmSubRow}>
      <IconButton aria-label="뒤로" onClick={onBack}>
        <Icon name="chevronLeft" size={20} />
      </IconButton>
      <h1 className={styles.dfmSubTitle}>{title}</h1>
      {action}
    </div>
    {description && <p className={styles.dfmSubDesc}>{description}</p>}
  </header>
);
