import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import styles from "./SettingRow.module.css";

export interface SettingRowProps {
  label: ReactNode;
  sub?: ReactNode;
  /** 오른쪽 칸의 폭(px). 입력칸은 정해 두고, 스위치와 버튼은 비워 둔다. */
  controlWidth?: 240 | 312;
  children?: ReactNode;
}

/** 쓸 수 있는 설정 한 줄 — 이름 + 설명 + 오른쪽 조작. 준비중인 항목은 ComingSoonCard 가 그린다. */
export function SettingRow({ label, sub, controlWidth, children }: SettingRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.label}>
        <b>{label}</b>
        {sub && <p>{sub}</p>}
      </div>
      <div className={cx(styles.control, controlWidth === 240 && styles.w240, controlWidth === 312 && styles.w312)}>
        {children}
      </div>
    </div>
  );
}
