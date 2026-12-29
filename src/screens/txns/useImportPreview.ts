import { useCallback, useState } from "react";
import { importCategories, type ImportRow } from "@/lib/transaction-import";
import { isInvalidRow, monthGroups, needsReview, reviewGroups, type ReviewFlag } from "./importPreviewRows";

export type UpdateRow = (line: number, change: (row: ImportRow) => ImportRow) => void;

/** 미리보기에서 접고 거르는 상태. 행의 값은 useTransactionImport 가 갖고 있다. */
export function useImportPreview(rows: readonly ImportRow[], changeRows: (update: (row: ImportRow) => ImportRow) => void, year: number) {
  // '기타만 보기'는 켤 때의 목록을 고정한다. 분류를 고른 행이 바로 사라지지 않는다.
  const [otherLines, setOtherLines] = useState<ReadonlySet<number> | null>(null);
  const [unfolded, setUnfolded] = useState<ReadonlySet<ReviewFlag>>(new Set());
  // 여러 달이면 첫 달만 펼친다. 접힌 달도 머리의 체크박스로 한 번에 넣고 뺄 수 있다.
  const [closed, setClosed] = useState<ReadonlySet<string>>(() =>
    new Set(monthGroups(rows.filter((row) => !needsReview(row)), year).slice(1).map((month) => month.key)));
  const [categories] = useState(() => ({ in: importCategories(rows, "in"), out: importCategories(rows, "out") }));

  const update = useCallback<UpdateRow>((line, change) =>
    changeRows((row) => row.line === line ? change(row) : row), [changeRows]);
  const selectAll = (targets: readonly ImportRow[], selected: boolean) => {
    const lines = new Set(targets.map((row) => row.line));
    changeRows((row) => lines.has(row.line) && row.selected !== selected ? { ...row, selected } : row);
  };

  const pending = rows.filter(needsReview);
  const regular = rows.filter((row) => !needsReview(row));
  const others = regular.filter((row) => row.txn.cat === "기타");
  const filtered = otherLines !== null;
  // 거래명이 빈 행은 '기타만 보기'에서도 숨기지 않는다.
  const months = monthGroups(otherLines
    ? regular.filter((row) => otherLines.has(row.line) || isInvalidRow(row))
    : regular, year);
  const foldable = months.length > 1;

  return {
    categories, update, selectAll,
    // 같은 내역을 다시 붙여넣으면 새 거래는 이체 정도만 남는다. 그때 이유를 먼저 알려 준다.
    alreadySaved: regular.length ? 0 : rows.filter((row) => row.duplicateOf && !row.duplicateOf.line).length,
    review: {
      groups: reviewGroups(rows, unfolded),
      total: pending.length,
      included: pending.filter((row) => row.selected).length,
      unfold: (flag: ReviewFlag) => setUnfolded((current) => new Set(current).add(flag)),
    },
    regular: {
      total: regular.length,
      selected: regular.filter((row) => row.selected).length,
      others: others.length,
      filtered,
      foldable,
      // 기타만 보기 중이거나 거래명이 빈 행이 있으면 접지 않는다.
      months: months.map((month) => ({
        ...month, expanded: !foldable || filtered || !closed.has(month.key) || month.rows.some(isInvalidRow),
      })),
      toggleOthers: () => setOtherLines(filtered ? null : new Set(others.map((row) => row.line))),
      toggleMonth: (key: string) => setClosed((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    },
  };
}
