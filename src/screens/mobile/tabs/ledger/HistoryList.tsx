import type { Ref } from "react";
import { Icon } from "@/components/Icon";
import { Amount, Button, Card, Row, RowList, Segmented } from "@/components/ui";
import type { Status } from "@/data/store";
import { MobileListState } from "@/screens/mobile/shared/MobileScreenState";
import { SwipeRow } from "@/screens/mobile/shared/SwipeRow";
import { txnName } from "@/screens/mobile/shared/txnName";
import { monthLabel } from "@/screens/txns/summary";
import type { Txn } from "@/types";
import type { LedgerScope } from "../ledgerHistory";
import { historySub, type HistoryDay } from "./historyRows";
import type { LedgerHistory } from "./useLedgerHistory";
import styles from "./history.module.css";

const SCOPES: readonly [LedgerScope, string][] =
  [["all", "전체"], ["out", "지출"], ["in", "수입"], ["sub", "정기"], ["uncat", "미분류"]];

export interface HistoryListProps extends Pick<LedgerHistory, "scope" | "month" | "counts" | "days" | "hasMore" | "onScope" | "onMore"> {
  /** 필터와 상관없이 기록이 하나라도 있는지 */
  hasTxns: boolean;
  status: Status;
  importRef?: Ref<HTMLButtonElement>;
  onImport: () => void;
  onAllMonths: () => void;
  onAdd: () => void;
  onOpenTxn: (txn: Txn) => void;
  onDeleteTxn: (txn: Txn) => Promise<void>;
}

export function HistoryList({
  scope, month, counts, days, hasMore, hasTxns, status, importRef,
  onScope, onMore, onImport, onAllMonths, onAdd, onOpenTxn, onDeleteTxn,
}: HistoryListProps) {
  return (
    <section aria-labelledby="m-led-list" className={styles.history}>
      <div>
        <div className={styles.historyHead}>
          <h2 id="m-led-list">내역</h2>
          <Button ref={importRef} variant="ghost" className={styles.import} onClick={onImport} aria-haspopup="dialog">
            <Icon name="upload" size={16} />
            거래 가져오기
          </Button>
        </div>
        {month && (
          <div className={styles.historyHead}>
            <span>{monthLabel(month)} 내역</span>
            <Button variant="ghost" className={styles.import} onClick={onAllMonths}>모든 달 보기</Button>
          </div>
        )}
        {/* 네 자리 건수는 글자 옆에 들어가지 않아 아래로 내린다. */}
        <Segmented aria-label="거래 필터" size="lg" block value={scope} onChange={onScope}
          className={styles.filter} data-stacked={counts.all > 999 || undefined}
          options={SCOPES.map(([value, label]) => ({ value, label: <>{label} <span>{counts[value]}</span></> }))} />
      </div>

      {days.length === 0 && (
        <Card padding="none">
          <MobileListState
            compact
            status={status}
            loading="거래를 불러오고 있어요…"
            error="거래를 불러오지 못했어요"
            empty={hasTxns ? { title: "해당 조건의 거래가 없어요" } : {
              title: "아직 기록한 거래가 없어요",
              description: "＋ 버튼으로 '점심 9500'처럼 한 줄로 적어 보세요.",
              action: <Button variant="primary" onClick={onAdd}>기록하기</Button>,
            }}
          />
        </Card>
      )}

      {days.map((day) => <DayGroup key={day.date} day={day} onOpenTxn={onOpenTxn} onDeleteTxn={onDeleteTxn} />)}

      {hasMore && <Button block onClick={onMore}>지난 기록 더 보기</Button>}
    </section>
  );
}

function DayGroup({ day, onOpenTxn, onDeleteTxn }: { day: HistoryDay } & Pick<HistoryListProps, "onOpenTxn" | "onDeleteTxn">) {
  return (
    <div>
      <div className={styles.dayHead}>
        <h3>{day.label} <span>{day.weekday}</span></h3>
        <Amount value={day.total} signed className={styles.dayTotal} />
      </div>
      <Card padding="none" className={styles.dayCard}>
        <RowList aria-label={`${day.label} 거래`}>
          {day.items.map((txn) => (
            <li key={txn.id}>
              <SwipeRow name={txnName(txn)} actions={[
                { label: "수정", color: "edit", icon: "edit", onClick: () => onOpenTxn(txn) },
                {
                  label: "삭제", color: "delete", icon: "trash",
                  confirm: `이 거래를 삭제할까요?\n${txnName(txn)}`,
                  onClick: () => onDeleteTxn(txn),
                },
              ]}>
                <Row height={56} onClick={() => onOpenTxn(txn)}
                  title={<span className={styles.txnTitle}>{txn.label || txn.cat}</span>}
                  sub={historySub(txn)}
                  trailing={<Amount value={txn.amount} type={txn.type} className={txn.type === "in" ? styles.txnIncome : styles.txnAmount} />} />
              </SwipeRow>
            </li>
          ))}
        </RowList>
      </Card>
    </div>
  );
}
