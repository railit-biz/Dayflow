import { memo, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Amount, Button, Card, EmptyState, Table } from "@/components/ui";
import type { Txn } from "@/types";
import { txnTableRows, type TxnPage } from "./txnRows";
import styles from "./TxnsPage.module.css";

interface TxnListProps {
  /** "2026년 12월" */
  period: string;
  view: TxnPage;
  /** 이 달에 거래가 하나라도 있는지. 빈 화면 문구를 고른다. */
  hasMonthTxns: boolean;
  today: string;
  yesterday: string;
  /** 필터 줄. 결과가 없어도 늘 보인다. */
  filters?: ReactNode;
  onSelect: (id: Txn["id"]) => void;
  onPage: (page: number) => void;
  onReset: () => void;
  onAdd?: () => void;
}

export function TxnList({ period, view, hasMonthTxns, today, yesterday, filters, onSelect, onPage, onReset, onAdd }: TxnListProps) {
  return (
    <Card as="section" padding="none" aria-label="거래 목록" className={styles.listCard}>
      {filters}
      {view.items.length === 0 ? (
        <EmptyState
          title={hasMonthTxns ? "조건에 맞는 거래가 없어요" : `${period}에는 기록이 없어요`}
          description={hasMonthTxns ? "다른 검색어나 필터로 찾아보세요." : "다른 달로 옮겨 보거나 새로 기록해 보세요."}
          action={hasMonthTxns
            ? <Button size="sm" onClick={onReset}>검색 및 필터 초기화</Button>
            : onAdd && <Button size="sm" onClick={onAdd}>거래 기록하기</Button>}
        />
      ) : <>
        <Table caption={`${period} 거래 내역`} minWidth={560} edge="card">
          <thead>
            <tr>
              <th scope="col" className={styles.colDate}>날짜</th>
              <th scope="col" className={styles.colLabel}>내역</th>
              <th scope="col" className={styles.colCat}>분류</th>
              <th scope="col" className={styles.colAmount} data-align="end">금액</th>
            </tr>
          </thead>
          <tbody>
            {txnTableRows(view.items, today, yesterday).map((row) => (
              <TxnLine key={row.txn.id} {...row} selected={row.txn.id === view.active?.id} onSelect={onSelect} />
            ))}
          </tbody>
        </Table>
        <nav className={styles.pager} aria-label="페이지">
          <span className={styles.range} aria-live="polite">{view.range}</span>
          {(view.hasPrevious || view.hasNext) && <div className={styles.pagerButtons}>
            <Button size="sm" disabled={!view.hasPrevious} onClick={() => onPage(view.page - 1)}>
              <Icon name="chevronLeft" size={16} />이전
            </Button>
            <Button size="sm" disabled={!view.hasNext} onClick={() => onPage(view.page + 1)}>
              다음<Icon name="chevronRight" size={16} />
            </Button>
          </div>}
        </nav>
      </>}
    </Card>
  );
}

const TxnLine = memo(function TxnLine({ txn, dateLabel, firstOfDay, selected, onSelect }: {
  txn: Txn;
  dateLabel: string;
  firstOfDay: boolean;
  selected: boolean;
  onSelect: (id: Txn["id"]) => void;
}) {
  return (
    <tr className={styles.row} data-selected={selected || undefined}>
      <td className={styles.date}>{firstOfDay ? dateLabel : <span className={styles.srOnly}>{dateLabel}</span>}</td>
      <th scope="row" className={styles.colLabel}>
        <button type="button" className={styles.rowButton} aria-pressed={selected} onClick={() => onSelect(txn.id)}>
          <span className={styles.label}>{txn.label}</span>
          {txn.counterparty && <span className={styles.note}>{txn.type === "in" ? "입금자" : "받는 분"} {txn.counterparty}</span>}
          {txn.note && <span className={styles.note}>{txn.note}</span>}
        </button>
      </th>
      <td className={styles.category}>{txn.cat}</td>
      <td data-align="end" className={styles.amount}><Amount value={txn.amount} type={txn.type === "in" ? "in" : "out"} /></td>
    </tr>
  );
});
