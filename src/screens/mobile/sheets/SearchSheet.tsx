"use client";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";
import { Field, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import type { SearchPick } from "./search/searchGroups";
import { SearchResults } from "./search/SearchResults";
import { useSearchSheet } from "./search/useSearchSheet";
import f from "./forms.module.css";
import styles from "./SearchSheet.module.css";

// 통합 검색 — 내 거래·일정·구독·메모·스티커·할 일을 실제 데이터에서 찾는다.
// 결과를 누르면 그 항목의 편집 시트/화면으로 바로 간다(MobileApp 의 onPick).

export type { SearchPick, SearchRoute } from "./search/searchGroups";

export interface SearchSheetProps {
  open: boolean;
  onClose: () => void;
  onPick: (pick: SearchPick) => void;
}

const FOCUS_DELAY_MS = 280;

export function SearchSheet({ open, onClose, onPick }: SearchSheetProps) {
  const { text, query, groups, change, showMore } = useSearchSheet();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const t = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      FOCUS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title="검색" size="full">
      <form
        role="search"
        className={cx(f.form, styles.bar)}
        onSubmit={(e) => {
          e.preventDefault();
          inputRef.current?.blur();
        }}
      >
        <Field
          label="거래 · 일정 · 구독 · 메모 검색"
          hideLabel
          leading={<Icon name="search" size={18} />}
          trailing={text && (
            <IconButton
              aria-label="검색어 지우기"
              variant="ghost"
              onClick={() => {
                change("");
                inputRef.current?.focus();
              }}
            >
              <Icon name="x" size={16} />
            </IconButton>
          )}
        >
          <input
            ref={inputRef}
            type="search"
            value={text}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="가게 이름, 거래 상대, 일정, 메모 내용…"
            onChange={(e) => change(e.target.value)}
          />
        </Field>
      </form>

      <SearchResults query={query} keyword={text.trim()} groups={groups} onPick={onPick} onMore={showMore} />
    </Sheet>
  );
}
