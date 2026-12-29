import type { Ref } from "react";
import { Icon } from "@/components/Icon";
import { Field, IconButton, Segmented } from "@/components/ui";
import type { TypeFilter } from "./useTxnsPage";
import styles from "./TxnsPage.module.css";

interface TxnFiltersProps {
  type: TypeFilter;
  cat: string;
  q: string;
  categories: readonly string[];
  searchRef?: Ref<HTMLInputElement>;
  onType: (value: TypeFilter) => void;
  onCat: (value: string) => void;
  onQuery: (value: string) => void;
  onClearQuery: () => void;
}

const TYPES: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "out", label: "지출" },
  { value: "in", label: "수입" },
];

export function TxnFilters({ type, cat, q, categories, searchRef, onType, onCat, onQuery, onClearQuery }: TxnFiltersProps) {
  return (
    <div className={styles.filters}>
      <Segmented aria-label="유형" value={type} onChange={onType} options={TYPES} />
      <Field label="분류" hideLabel className={styles.selectField}>
        <select value={cat} onChange={(event) => onCat(event.target.value)}>
          <option value="all">분류 전체</option>
          {categories.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </Field>
      <Field label="거래 검색" hideLabel className={styles.searchField} leading={<Icon name="search" size={16} />}
        trailing={q ? (
          <IconButton size="sm" variant="ghost" aria-label="검색어 지우기" onClick={onClearQuery}>
            <Icon name="x" size={14} />
          </IconButton>
        ) : undefined}>
        <input ref={searchRef} type="search" placeholder="가게 이름, 거래 상대, 메모, 분류로 찾기" value={q}
          onChange={(event) => onQuery(event.target.value)} />
      </Field>
    </div>
  );
}
