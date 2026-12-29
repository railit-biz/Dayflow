import { Amount, Card, Row, RowList, TextLink } from "@/components/ui";
import { shortDayLabel } from "@/lib/day-label";
import { SwipeRow } from "@/screens/mobile/shared/SwipeRow";
import { txnName } from "@/screens/mobile/shared/txnName";
import type { Txn } from "@/types";
import styles from "../Home.module.css";

export interface RecentCardProps {
  txns: readonly Txn[];
  /** "YYYY-MM-DD" */
  today: string;
  onOpenLedger: () => void;
  onOpenTxn: (txn: Txn) => void;
  onDeleteTxn: (txn: Txn) => Promise<void>;
}

export function RecentCard({ txns, today, onOpenLedger, onOpenTxn, onDeleteTxn }: RecentCardProps) {
  return (
    <Card
      as="section"
      padding="sm"
      heading="최근 거래"
      touchHead
      className={styles.card}
      actions={<TextLink onClick={onOpenLedger}>전체</TextLink>}
    >
      {txns.length === 0 ? (
        <p className={styles.empty}>아직 기록한 거래가 없어요</p>
      ) : (
        <RowList className={styles.rows}>
          {txns.map((txn) => (
            <li key={txn.id}>
              <SwipeRow
                name={txnName(txn)}
                actions={[
                  { label: "수정", color: "edit", icon: "edit", onClick: () => onOpenTxn(txn) },
                  {
                    label: "삭제",
                    color: "delete",
                    icon: "trash",
                    confirm: `이 거래를 삭제할까요?\n${txnName(txn)}`,
                    onClick: () => onDeleteTxn(txn),
                  },
                ]}
              >
                <Row
                  height={56}
                  onClick={() => onOpenTxn(txn)}
                  title={<span className={styles.clamp}>{txn.label || txn.cat}</span>}
                  sub={[shortDayLabel(txn.date, today), txn.cat].filter(Boolean).join(" · ")}
                  trailing={
                    <Amount
                      value={txn.amount}
                      type={txn.type === "in" ? "in" : "out"}
                      className={txn.type === "in" ? styles.rowIncome : styles.rowAmount}
                    />
                  }
                />
              </SwipeRow>
            </li>
          ))}
        </RowList>
      )}
    </Card>
  );
}
