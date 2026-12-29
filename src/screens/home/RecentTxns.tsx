import { Icon } from "@/components/Icon";
import { Amount, Button, Card, EmptyState, IconButton, Table, TextLink } from "@/components/ui";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import type { Txn } from "@/types";
import type { RecentRow } from "./recentRows";
import styles from "./RecentTxns.module.css";

export interface RecentTxnsProps {
  /** recentRows 결과 */
  rows: readonly RecentRow[];
  onEditTxn: (txn: Txn) => void;
  onAdd: () => void;
}

/** 홈 "최근 거래" 5건 */
export function RecentTxns({ rows, onEditTxn, onAdd }: RecentTxnsProps) {
  return (
    <Card
      as="section"
      padding="none"
      heading="최근 거래"
      actions={<TextLink href="/dashboard/txns">전체 거래</TextLink>}
      className={styles.card}
    >
      {rows.length === 0 ? (
        <EmptyState
          compact
          title="아직 기록한 거래가 없어요"
          description="첫 거래를 남기면 최근 5건을 여기서 보여드려요."
          action={<Button size="sm" onClick={onAdd}>기록하기</Button>}
        />
      ) : (
        <Table caption="최근 거래" minWidth={560} edge="card" className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.colDate}>날짜</th>
              <th scope="col" className={styles.colLabel}>내역</th>
              <th scope="col" className={styles.colCat}>분류</th>
              <th scope="col" className={styles.colAmount} data-align="end">금액</th>
              <th scope="col" className={styles.edit}>
                <span className={accessibility.visuallyHidden}>수정</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ txn, day, firstOfDay }) => (
              <tr key={txn.id}>
                <td className={styles.date}>
                  <time dateTime={txn.date} className={firstOfDay ? undefined : accessibility.visuallyHidden}>{day}</time>
                </td>
                <th scope="row" className={styles.label}>
                  {txn.label}
                  {txn.note && <span className={styles.note}> {txn.note}</span>}
                </th>
                <td>{txn.cat || "기타"}</td>
                <td data-align="end"><Amount value={txn.amount} type={txn.type} /></td>
                <td className={styles.edit}>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={`${[txn.label, txn.note].filter(Boolean).join(" ")} 수정`}
                    title="수정"
                    onClick={() => onEditTxn(txn)}
                  >
                    <Icon name="edit" size={16} />
                  </IconButton>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
