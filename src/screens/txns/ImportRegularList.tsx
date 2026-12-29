import { memo, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Amount, Badge, Chip } from "@/components/ui";
import { editImportLabel, type ImportRow } from "@/lib/transaction-import";
import { isInvalidRow, rowDate, type MonthGroup } from "./importPreviewRows";
import { CategorySelect, RememberCategory, type ImportRowProps } from "./ImportRowParts";
import styles from "./ImportPreview.module.css";

/** repeatedDay: 바로 윗줄과 같은 날. 넓은 화면에서는 날짜를 눈에만 숨기고 읽히게는 둔다. */
const RegularRow = memo(function RegularRow({ row, busy, update, categories, learned, onRemember, repeatedDay }: ImportRowProps & { repeatedDay: boolean }) {
  const { line, txn, selected } = row;
  const invalid = isInvalidRow(row);
  const label = txn.label.trim();
  // null 이면 보기 상태다. 고치는 동안은 입력값만 들고 있다가 포커스를 벗어나거나 Enter 를 누르면 미리보기에 반영한다.
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const nameButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const drafting = draft !== null;
  // 거래명이 빈 행은 늘 입력 칸으로 둔다. 저장 버튼 옆 안내에서 바로 찾아갈 수 있다.
  const editing = drafting || invalid;

  useLayoutEffect(() => {
    if (drafting && input.current && input.current !== document.activeElement) {
      input.current.focus();
      input.current.select();
    }
  }, [drafting]);
  useLayoutEffect(() => {
    if (!editing && returnFocus.current) nameButton.current?.focus();
    returnFocus.current = false;
  }, [editing]);

  const commit = () => {
    if (draft === null) return;
    if (draft !== txn.label) update(line, (r) => editImportLabel(r, draft));
    setDraft(null);
  };

  return (
    <li className={styles.item} data-selected={selected}>
      <label className={styles.check}>
        <input type="checkbox" aria-label={`${line}행 선택`} checked={selected} disabled={busy}
          onChange={(e) => update(line, (r) => ({ ...r, selected: e.target.checked }))} />
      </label>
      <span className={styles.date} data-repeat={repeatedDay}><span>{rowDate(txn.date)}</span></span>
      {editing ? (
        <input ref={input} className={styles.nameInput} type="text" aria-label={`${line}행 거래명`} autoComplete="off"
          enterKeyHint="done" placeholder="거래명을 입력해 주세요" aria-invalid={invalid} disabled={busy}
          value={draft ?? txn.label}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              returnFocus.current = !!draft?.trim();
              commit();
            } else if (e.key === "Escape" && drafting) {
              // 창을 닫지 않고 고치던 값만 버린다.
              e.preventDefault();
              returnFocus.current = true;
              setDraft(null);
            }
          }} />
      ) : (
        <button ref={nameButton} type="button" className={styles.nameButton} data-empty={!label} disabled={busy}
          aria-label={`${label || "거래명 없음"}, 거래명 고치기`} onClick={() => setDraft(txn.label)}>
          {label || "거래명 없음"}
        </button>
      )}
      <span className={styles.time}>{txn.time}</span>
      <CategorySelect row={row} update={update} busy={busy} categories={categories} className={styles.cat} />
      <Amount value={txn.amount} type={txn.type} className={styles.amount} />
      <RememberCategory row={row} busy={busy} learned={learned} onRemember={onRemember} />
    </li>
  );
});

interface ImportRegularListProps extends Omit<ImportRowProps, "row"> {
  months: ReadonlyArray<MonthGroup & { expanded: boolean }>;
  /** 달이 여럿이라 접고 펼 수 있는지 */
  foldable: boolean;
  selected: number;
  others: number;
  /** '기타'만 보는 중 */
  filtered: boolean;
  toggleOthers: () => void;
  toggleMonth: (key: string) => void;
  selectAll: (rows: readonly ImportRow[], selected: boolean) => void;
}

/** 그대로 가져와요: 달마다 접는 짧은 행 목록 */
export function ImportRegularList({ months, foldable, selected, others, filtered, toggleOthers, toggleMonth, selectAll, ...row }: ImportRegularListProps) {
  const titleId = useId();
  const { busy } = row;
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.sectionHead}>
        <div>
          <h4 id={titleId}>그대로 가져와요 <Badge>{selected}</Badge></h4>
          <p>거래명이나 분류를 누르면 바로 고칠 수 있어요.</p>
        </div>
        {(others > 0 || filtered) && (
          <Chip size="sm" className={styles.filter} selected={filtered} disabled={busy} onClick={toggleOthers}>‘기타’ {others}건만 보기</Chip>
        )}
      </div>
      <div className={styles.list}>
        {months.map(({ key, label, rows, selected: count, income, expense, expanded }) => {
          const every = count === rows.length;
          const listId = `${titleId}-${key}`;
          const summary = (
            <>
              <span className={styles.monthName}>{label}</span>
              <span className={styles.monthCount}>{every ? `${rows.length}건` : `${rows.length}건 중 ${count}건`}</span>
              <span className={styles.monthTotals}>
                {income > 0 && <Amount value={income} type="in" />}
                {expense > 0 && <Amount value={-expense} type="out" />}
              </span>
            </>
          );
          return (
            <div key={key} className={styles.group}>
              <div className={styles.monthHead}>
                <label className={styles.check}>
                  <input type="checkbox" aria-label={`${label} 전체 선택`} checked={every} disabled={busy}
                    ref={(el) => { if (el) el.indeterminate = count > 0 && !every; }}
                    onChange={() => selectAll(rows, !every)} />
                </label>
                {foldable ? (
                  <button type="button" className={styles.monthButton} aria-expanded={expanded}
                    aria-controls={expanded ? listId : undefined} disabled={busy} onClick={() => toggleMonth(key)}>
                    {summary}
                    <Icon name={expanded ? "chevronUp" : "chevronDown"} size={16} />
                  </button>
                ) : (
                  <div className={styles.monthButton}>{summary}</div>
                )}
              </div>
              {expanded && (
                <ul id={listId} className={styles.rows} aria-label={`${label} 거래`}>
                  {rows.map((item, i) => (
                    <RegularRow key={item.line} row={item} repeatedDay={rows[i - 1]?.txn.date === item.txn.date} {...row} />
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
