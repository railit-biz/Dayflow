import { Avatar, Card } from "@/components/ui";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import type { PlanAccess } from "@/data/plan/types";
import type { ProfileStats } from "./profileStats";
import styles from "../Profile.module.css";

export interface AccountCardProps {
  name: string;
  avatarUrl?: string;
  access: PlanAccess;
  stats: ProfileStats;
}

export function AccountCard({ name, avatarUrl, access, stats }: AccountCardProps) {
  const items = [
    { label: "이번 달 기록", value: stats.month, unit: "건" },
    { label: "전체 기록", value: stats.total, unit: "건" },
    { label: "기록 시작", value: stats.days, unit: "일째" },
  ];
  return (
    <Card as="section" padding="sm" aria-label="내 계정">
      <div className={styles.account}>
        <Avatar name={name} src={avatarUrl} size={56} fallback="나" />
        <div className={styles.accountText}>
          <p className={styles.name}>{name}</p>
          {(access === "free" || access === "pro") && (
            <p className={styles.plan}>
              {access === "pro" ? "Pro 플랜" : "무료 플랜"} · 스티커 {STICKY_LIMIT[access]}장
            </p>
          )}
        </div>
      </div>
      <dl className={styles.stats}>
        {items.map(({ label, value, unit }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><b>{value.toLocaleString("ko-KR")}</b>{unit}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
