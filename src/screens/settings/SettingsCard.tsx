import type { ReactNode } from "react";
import { Card } from "@/components/ui";
import styles from "./SettingRow.module.css";

/** SettingRow 를 담는 카드. 줄마다 위아래 여백이 있어 머리와 바닥 여백을 줄인다. */
export function SettingsCard({ heading, children }: { heading: string; children: ReactNode }) {
  return <Card as="section" heading={heading} className={styles.card}>{children}</Card>;
}
