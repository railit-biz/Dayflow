"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Amount, Button, EmptyState, Field } from "@/components/ui";
import { useRecordSearch } from "@/hooks/useRecordSearch";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { PER_GROUP, searchGroups, type SearchPick, type SearchRoute } from "./search/searchGroups";
import f from "./forms.module.css";
import styles from "./SearchSheet.module.css";

// 통합 검색 — 내 거래·일정·구독·메모·스티커·할 일을 실제 데이터에서 찾는다.
// 결과를 누르면 그 항목의 편집 시트/화면으로 바로 간다(MobileApp 의 onPick).

export type { SearchPick, SearchRoute };

export interface SearchSheetProps {
  open: boolean;
  onClose: () => void;
  onPick: (pick: SearchPick) => void;
}

const FOCUS_DELAY_MS = 280;

const SHORTCUTS: ReadonlyArray<{ route: SearchRoute; icon: string; label: string }> = [
  { route: "ledger", icon: "receipt", label: "거래 내역" },
  { route: "calendar", icon: "cal", label: "캘린더" },
  { route: "memo", icon: "note", label: "메모" },
  { route: "subs", icon: "repeat", label: "구독 관리" },
];

export function SearchSheet({ open, onClose, onPick }: SearchSheetProps) {
  const [q, setQ] = useState("");
  const [limits, setLimits] = useState<Record<string, number>>({});
  const query = useDeferredValue(q.trim().toLowerCase());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const t = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      FOCUS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [open]);

  const { txnHits, eventHits, memoHits, subHits, stickyHits, todoHits } = useRecordSearch(query, "newest");
  const groups = useMemo(
    () => query ? searchGroups(query, { txnHits, eventHits, memoHits, subHits, stickyHits, todoHits }, limits) : [],
    [query, txnHits, eventHits, subHits, memoHits, stickyHits, todoHits, limits],
  );

  const total = groups.reduce((a, g) => a + g.total, 0);

  return (
    <Sheet open={open} onClose={onClose} title="검색" size="full">
      <form
        role="search"
        className={`${f.form} ${styles.bar}`}
        onSubmit={(e) => {
          e.preventDefault();
          inputRef.current?.blur();
        }}
      >
        <Field
          label="거래 · 일정 · 구독 · 메모 검색"
          hideLabel
          leading={<Icon name="search" size={18} />}
        >
          <input
            ref={inputRef}
            type="search"
            value={q}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="가게 이름, 거래 상대, 일정, 메모 내용…"
            onChange={(e) => { setQ(e.target.value); setLimits({}); }}
          />
        </Field>
      </form>

      {!query && (
        <section aria-labelledby="m-search-short">
          <h3 id="m-search-short" className={styles.groupTitle}>
            바로 가기
          </h3>
          <div className={styles.shortcuts}>
            {SHORTCUTS.map((s) => (
              <button
                key={s.route}
                type="button"
                className={styles.shortcut}
                onClick={() => onPick({ kind: "route", route: s.route })}
              >
                <span className={styles.ico} aria-hidden="true">
                  <Icon name={s.icon} size={18} />
                </span>
                {s.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {query && total === 0 && (
        <EmptyState title={`"${q.trim()}" 결과가 없어요`} description="다른 낱말로 찾아보세요." />
      )}

      {query && total > 0 && (
        <>
          <p className={styles.count} aria-live="polite">
            {total.toLocaleString("ko-KR")}개 찾았어요
          </p>
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label} className={styles.group}>
              <h3 className={styles.groupTitle}>
                {g.label}
                {g.total > g.hits.length && (
                  <span className={styles.more}>
                    {g.total}개 중 {g.hits.length}개
                  </span>
                )}
              </h3>
              <ul className={styles.list}>
                {g.hits.map((h) => (
                  <li key={h.key}>
                    <button type="button" className={styles.hit} onClick={() => onPick(h.pick)}>
                      <span className={styles.ico} aria-hidden="true">
                        <Icon name={h.icon} size={18} />
                      </span>
                      <span className={styles.hitText}>
                        <span className={styles.hitTitle}>
                          <Highlight text={h.title} query={query} />
                        </span>
                        {h.sub && (
                          <span className={styles.hitSub}>
                            <Highlight text={h.sub} query={query} />
                          </span>
                        )}
                      </span>
                      {h.amount && <span className={styles.hitAmount}><Amount value={h.amount.value} type={h.amount.type} /></span>}
                    </button>
                  </li>
                ))}
              </ul>
              {g.total > g.hits.length && (
                <Button onClick={() => setLimits((prev) => ({ ...prev, [g.label]: g.hits.length + PER_GROUP }))}>
                  {g.label} 더 보기
                </Button>
              )}
            </section>
          ))}
        </>
      )}
    </Sheet>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query);
  if (!query || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className={styles.mark}>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}
