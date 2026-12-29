import { Button } from "@/components/ui";
import { withRo, type CategoryRule } from "@/lib/ledger-automation";
import type { ImportRow } from "@/lib/transaction-import";
import type { TxnType } from "@/types";
import { rememberable } from "./importPreviewRows";
import type { UpdateRow } from "./useImportPreview";
import styles from "./ImportPreview.module.css";

/** 두 목록의 행이 함께 받는 값. 행은 memo 라서 고칠 때마다 새로 만들지 않는 값만 넣는다. */
export interface ImportRowProps {
  row: ImportRow;
  busy: boolean;
  update: UpdateRow;
  /** 저장한 규칙이나 이전 기록에서 채운 분류는 기본 목록에 없을 수 있어 미리보기를 열 때 정한다. */
  categories: Record<TxnType, readonly string[]>;
  /** 저장된 자동 분류 */
  learned: ReadonlyMap<string, string>;
  onRemember: (rule: Omit<CategoryRule, "id">) => Promise<unknown>;
}

export function CategorySelect({ row, update, busy, categories, id, className }:
  Pick<ImportRowProps, "row" | "update" | "busy" | "categories"> & { id?: string; className?: string }) {
  const { line, txn } = row;
  return (
    <select id={id} className={className} aria-label={`${line}행 분류`} data-other={txn.cat === "기타"} value={txn.cat} disabled={busy}
      onChange={(e) => update(line, (r) => ({
        ...r, categoryPicked: true, ruleApplied: false, suggested: false, txn: { ...r.txn, cat: e.target.value },
      }))}>
      {categories[txn.type].map((cat) => <option key={cat}>{cat}</option>)}
    </select>
  );
}

export function RememberCategory({ row, busy, learned, onRemember }: Pick<ImportRowProps, "row" | "busy" | "learned" | "onRemember">) {
  const memory = rememberable(row, learned);
  if (!memory) return null;
  const { kind, party, category, saved } = memory;
  return (
    <div className={styles.remember}>
      {saved ? <span>자동 분류 · {party} → {category}</span> : (
        <Button size="sm" disabled={busy} onClick={() => void onRemember({ kind, party, category })}>
          {party} · 다음부터 {withRo(category)} 분류
        </Button>
      )}
    </div>
  );
}
