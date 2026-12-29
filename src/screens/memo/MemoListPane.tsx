import { useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, Field, IconButton, Segmented } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import a11y from "@/components/ui/visuallyHidden.module.css";
import { memoExcerpt, memoUpdatedLabel } from "@/data/memos";
import type { MemoDoc } from "@/types";
import { memoTitle } from "./memoList";
import type { MemoSort } from "./memoSearch";
import styles from "./MemoPage.module.css";

const SORT_OPTIONS: ReadonlyArray<{ value: MemoSort; label: string }> = [
  { value: "updated", label: "최근순" },
  { value: "title", label: "가나다" },
];

export interface MemoListPaneProps {
  filtered: readonly MemoDoc[];
  /** 목록 머리의 "전체 메모 7개" */
  summary: string;
  selectedId?: MemoDoc["id"];
  search: string;
  setSearch: (search: string) => void;
  sort: MemoSort;
  setSort: (sort: MemoSort) => void;
  busy: boolean;
  /** 방금 지운 메모가 있던 줄. 목록과 편집기 어느 쪽에서 지워도 새 객체로 온다. */
  deletedRow: { index: number } | null;
  onSelect: (id: MemoDoc["id"]) => void;
  onToggleStar: (memo: MemoDoc) => void;
  onDelete: (memo: MemoDoc) => void;
}

export function MemoListPane({
  filtered,
  summary,
  selectedId,
  search,
  setSearch,
  sort,
  setSort,
  busy,
  deletedRow,
  onSelect,
  onToggleStar,
  onDelete,
}: MemoListPaneProps) {
  const searchInput = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // 지운 줄이나 편집기가 사라져 포커스를 잃으면 그 자리에 온 메모로 옮긴다.
  useEffect(() => {
    if (!deletedRow) return;
    // 그사이 사용자가 다른 곳으로 옮겼으면 건드리지 않는다.
    if (document.activeElement && document.activeElement !== document.body) return;
    const rows = list.current?.children;
    const row = rows?.[Math.min(deletedRow.index, rows.length - 1)];
    (row?.querySelector("button") ?? searchInput.current)?.focus();
  }, [deletedRow]);
  const searching = Boolean(search.trim());
  return (
    <section className={styles.listCol} aria-label="메모 목록">
      <div className={styles.listHead}>
        <Field label="메모 검색" hideLabel leading={<Icon name="search" size={16} />}>
          <input
            ref={searchInput}
            type="search"
            placeholder="메모 검색…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
        <div className={styles.listTools}>
          <span>{summary}</span>
          <Segmented aria-label="정렬" size="sm" value={sort} onChange={setSort} options={SORT_OPTIONS} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title={searching ? "검색과 맞는 메모가 없어요" : "이 폴더엔 아직 메모가 없어요"}
          action={searching ? (
            <Button
              size="sm"
              onClick={() => {
                setSearch("");
                searchInput.current?.focus();
              }}
            >
              검색어 지우기
            </Button>
          ) : undefined}
        />
      ) : (
        <ul ref={list} className={styles.list}>
          {filtered.map((m) => {
            const on = selectedId === m.id;
            const title = memoTitle(m);
            return (
              <li key={m.id} className={cx(styles.row, on && styles.on)}>
                <button
                  type="button"
                  className={styles.rowMain}
                  aria-current={on ? "true" : undefined}
                  onClick={() => onSelect(m.id)}
                >
                  <span className={styles.rowTitle}>
                    {m.pinned && (
                      <span className={styles.pinMark} title="고정됨">
                        <Icon name="pinFilled" size={14} />
                        <span className={a11y.visuallyHidden}>고정됨 · </span>
                      </span>
                    )}
                    {title}
                  </span>
                  <span className={styles.rowExcerpt}>{memoExcerpt(m)}</span>
                  <span className={styles.rowMeta}>
                    <span>{memoUpdatedLabel(m)}</span>
                    {m.tags.length > 0 && <span>{m.tags.slice(0, 2).map((tag) => `#${tag}`).join(" ")}</span>}
                  </span>
                </button>
                <span className={styles.rowActions}>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-pressed={m.starred}
                    aria-label={`${title} 즐겨찾기`}
                    title={m.starred ? "즐겨찾기 해제" : "즐겨찾기"}
                    onClick={() => { if (!busy) onToggleStar(m); }}
                    aria-disabled={busy}
                  >
                    <Icon name={m.starred ? "starFilled" : "star"} size={16} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    className={styles.trash}
                    aria-label={`${title} 메모 삭제`}
                    title="삭제"
                    onClick={() => { if (!busy) onDelete(m); }}
                    aria-disabled={busy}
                  >
                    <Icon name="trash" size={16} />
                  </IconButton>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
