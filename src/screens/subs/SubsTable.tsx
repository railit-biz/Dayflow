import { Icon } from "@/components/Icon";
import { Amount, Badge, Card, IconButton, Segmented, Table } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { formatBillingRule, formatStarted, monthlyCost, subscriptionInitial } from "@/data/subscriptions";
import type { Subscription } from "@/types";
import { dueLabel, isDueSoon, type SubRow, type SubSortKey } from "./subsModel";
import styles from "./SubsTable.module.css";

const SORT_OPTIONS: { value: SubSortKey; label: string }[] = [
  { value: "due", label: "결제일순" },
  { value: "price", label: "금액순" },
  { value: "name", label: "이름순" },
];

export interface SubsTableProps {
  rows: readonly SubRow[];
  sortBy: SubSortKey;
  onSort: (key: SubSortKey) => void;
  onEdit: (sub: Subscription) => void;
}

export function SubsTable({ rows, sortBy, onSort, onEdit }: SubsTableProps) {
  return (
    <Card as="section" padding="none" aria-labelledby="subs-list">
      <div className={styles.head}>
        <h2 id="subs-list" className={styles.heading}>구독 목록 {rows.length}건</h2>
        <Segmented aria-label="정렬" size="sm" options={SORT_OPTIONS} value={sortBy} onChange={onSort} />
      </div>
      <Table caption="구독 목록" minWidth={860} edge="card" className={styles.table}>
        <colgroup>
          <col className={styles.colName} />
          <col className={styles.colCat} />
          <col className={styles.colRule} />
          <col className={styles.colNext} />
          <col className={styles.colStart} />
          <col className={styles.colPrice} />
          <col className={styles.colEdit} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">구독</th>
            <th scope="col">카테고리</th>
            <th scope="col">결제일</th>
            <th scope="col">다음 결제</th>
            <th scope="col">시작</th>
            <th scope="col" data-align="end">금액</th>
            <th scope="col"><span className={accessibility.visuallyHidden}>수정</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => <SubTableRow key={row.sub.id} row={row} onEdit={onEdit} />)}
        </tbody>
      </Table>
    </Card>
  );
}

function SubTableRow({ row: { sub, paused, due, nextDate }, onEdit }: {
  row: SubRow;
  onEdit: (sub: Subscription) => void;
}) {
  const priceNote = [
    sub.cycle === "년" && "매년",
    paused ? "합계에서 제외" : sub.cycle === "년" && <>한 달 <Amount value={monthlyCost(sub)} /></>,
  ].filter(Boolean);
  return (
    // id 와 tabIndex 는 통합 검색에서 이 줄로 바로 오는 데 쓴다.
    <tr id={`sub-${sub.id}`} tabIndex={-1} className={cx(styles.row, paused && styles.paused)}>
      <th scope="row">
        <span className={styles.service}>
          <span className={styles.mark} aria-hidden="true">{subscriptionInitial(sub)}</span>
          <span className={styles.name}>{sub.name}</span>
        </span>
      </th>
      <td className={styles.sub}>{sub.cat}</td>
      <td className={styles.sub}>{formatBillingRule(sub)}</td>
      <td>
        {paused ? <Badge>일시정지</Badge> : due === null ? "—" : (
          <span className={styles.next}>
            {nextDate}{" "}
            {isDueSoon(due)
              ? <Badge tone="highlight">{dueLabel(due)}</Badge>
              : <span className={styles.later}>{due}일 뒤</span>}
          </span>
        )}
      </td>
      <td className={styles.started}>{formatStarted(sub)}</td>
      <td data-align="end" className={styles.price}>
        <Amount value={sub.price} />
        {priceNote.length > 0 && (
          <>
            {" "}
            <span className={styles.priceNote}>
              {priceNote[0]}{priceNote.length > 1 && <> · {priceNote[1]}</>}
            </span>
          </>
        )}
      </td>
      <td className={styles.editCell}>
        <IconButton size="sm" variant="ghost" className={styles.edit}
          aria-label={`${sub.name} 수정`} onClick={() => onEdit(sub)}>
          <Icon name="edit" size={18} />
        </IconButton>
      </td>
    </tr>
  );
}
