import { memo, useId, useRef } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/Icon";
import { Amount, Badge, Button, Segmented, type BadgeTone } from "@/components/ui";
import { formatAmount } from "@/lib/format";
import { applyPrevious, editImportLabel, type ImportRow } from "@/lib/transaction-import";
import { FLAG_LABEL, isInvalidRow, reviewNote, reviewText, rowDate, type ReviewFlag, type ReviewGroup } from "./importPreviewRows";
import { CategorySelect, RememberCategory, type ImportRowProps } from "./ImportRowParts";
import styles from "./ImportPreview.module.css";

const FLAG_TONE: Record<ReviewFlag, BadgeTone> = { duplicate: "alert", transfer: "highlight", autopay: "highlight", cash: "neutral" };
const INCLUDE_OPTIONS = [
  { value: "in", label: "포함" },
  { value: "out", label: "제외" },
] as const;

const ReviewRow = memo(function ReviewRow({ row, busy, update, categories, learned, onRemember, year }: ImportRowProps & { year: number }) {
  const uid = useId();
  const { line, txn, duplicateOf, selected } = row;
  const { title, labelName, partyName } = reviewText(row);
  const note = reviewNote(row);
  const showFields = selected && (row.transfer || isInvalidRow(row));

  return (
    <li className={styles.review} data-selected={selected} data-line={line}>
      <div className={styles.reviewHead}>
        <div className={styles.reviewInfo}>
          <strong className={styles.title}>{title}</strong>
          <p className={styles.meta}>
            {rowDate(txn.date, year)} {txn.time}
            {row.source && <span className={styles.source} title={row.source}> · 원문 {row.source}</span>}
          </p>
        </div>
        <Amount value={txn.amount} type={txn.type} className={styles.reviewAmount} />
        <Segmented size="sm" className={styles.include} aria-label={`${line}행 포함 여부`} options={INCLUDE_OPTIONS}
          disabled={busy} value={selected ? "in" : "out"}
          onChange={(value) => update(line, (r) => ({ ...r, selected: value === "in" }))} />
      </div>
      {duplicateOf && (
        <p className={styles.compare}>
          <span>{duplicateOf.line ? `${duplicateOf.line}행` : "이미 저장된 거래"}</span>
          <span className={styles.compareText}>
            {rowDate(duplicateOf.date, year)} {duplicateOf.time} · {duplicateOf.label}
          </span>
          <span className={styles.compareAmount}>{formatAmount(duplicateOf.amount, { type: duplicateOf.amount > 0 ? "in" : "out" })}</span>
        </p>
      )}
      {note && (
        <div className={styles.note}>
          <Icon name={row.suggested || row.transferType === "bill" ? "check" : "alert"} size={16} />
          <p>{note}</p>
          {row.previous && (
            <Button size="sm" disabled={busy} onClick={() => update(line, applyPrevious)}>이 용도로 포함</Button>
          )}
        </div>
      )}
      {showFields && (
        <div className={styles.fields}>
          <div className={styles.field} data-area="label">
            <label htmlFor={`${uid}-label`}>{labelName}</label>
            <input id={`${uid}-label`} type="text" aria-label={`${line}행 ${labelName}`} autoComplete="off" value={txn.label} disabled={busy}
              placeholder={row.previous ? `${labelName} (지난번: ${row.previous.label})` : labelName}
              aria-invalid={isInvalidRow(row)}
              onChange={(e) => update(line, (r) => editImportLabel(r, e.target.value))} />
          </div>
          {row.transfer && !row.transferType && (
            <div className={styles.field} data-area="party">
              <label htmlFor={`${uid}-party`}>{partyName}</label>
              <input id={`${uid}-party`} type="text" aria-label={`${line}행 ${partyName}`} autoComplete="off" value={txn.counterparty ?? ""}
                disabled={busy} placeholder={partyName}
                // 이전 용도는 상대방 이름으로 찾은 것이라 상대가 바뀌면 함께 지운다.
                onChange={(e) => update(line, (r) => ({
                  ...r, suggested: false, previous: undefined, ruleApplied: false,
                  txn: { ...r.txn, counterparty: e.target.value, ...(r.suggested ? { label: "이체" } : {}), ...((r.ruleApplied || r.suggested) ? { cat: "이체" } : {}) },
                }))} />
            </div>
          )}
          <div className={styles.field} data-area="cat">
            <label htmlFor={`${uid}-cat`}>분류</label>
            <CategorySelect row={row} update={update} busy={busy} categories={categories} id={`${uid}-cat`} />
          </div>
        </div>
      )}
      <RememberCategory row={row} busy={busy} learned={learned} onRemember={onRemember} />
    </li>
  );
});

interface ImportReviewListProps extends Omit<ImportRowProps, "row"> {
  groups: readonly ReviewGroup[];
  total: number;
  included: number;
  year: number;
  unfold: (flag: ReviewFlag) => void;
  selectAll: (rows: readonly ImportRow[], selected: boolean) => void;
}

/** 확인이 필요해요: 중복·이체·자동이체·현금 묶음 */
export function ImportReviewList({ groups, total, included, unfold, selectAll, ...row }: ImportReviewListProps) {
  const titleId = useId();
  const list = useRef<HTMLDivElement>(null);
  const { busy } = row;
  const showRest = ({ flag, all, shown }: ReviewGroup) => {
    const first = all.find((item) => !shown.includes(item));
    flushSync(() => unfold(flag));
    // 버튼이 사라지므로 처음 펼친 거래의 포함 여부로 포커스를 옮긴다.
    list.current?.querySelector<HTMLElement>(`[data-line="${first?.line}"] button`)?.focus();
  };

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.sectionHead}>
        <div>
          <h4 id={titleId}>확인이 필요해요 <Badge tone="highlight">{total}</Badge></h4>
          <p>중복·이체·자동이체로 보이는 거래예요. 가져올 것만 포함해 주세요.</p>
        </div>
        <span className={styles.count} aria-live="polite">{included}건 포함</span>
      </div>
      <div className={styles.list} ref={list}>
        {groups.map((group) => {
          const { flag, all, shown, hiddenIncluded } = group;
          const name = `${FLAG_LABEL[flag]} ${all.length}건`;
          const every = all.every((item) => item.selected);
          const action = every ? "모두 제외" : "모두 포함";
          return (
            <div key={flag} className={styles.group}>
              <div className={styles.groupHead}>
                <Badge tone={FLAG_TONE[flag]} className={flag === "cash" ? styles.cash : undefined}>{FLAG_LABEL[flag]}</Badge>
                <span>{all.length}건</span>
                {all.length > 1 && (
                  <Button variant="ghost" size="sm" disabled={busy} aria-label={`${name} ${action}`} onClick={() => selectAll(all, !every)}>
                    {action}
                  </Button>
                )}
              </div>
              <ul aria-label={name}>
                {shown.map((item) => <ReviewRow key={item.line} row={item} {...row} />)}
              </ul>
              {shown.length < all.length && (
                <Button variant="ghost" size="sm" block className={styles.more} disabled={busy} onClick={() => showRest(group)}>
                  나머지 {all.length - shown.length}건 더 보기{hiddenIncluded > 0 && ` · ${hiddenIncluded}건 포함`}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
