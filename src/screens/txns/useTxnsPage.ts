import { useMemo, useState } from "react";
import { saveFailure } from "@/data/source/save-error";
import { useTransactions } from "@/data/transactions";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import { buildTransactionsCsv, triggerDownload } from "@/lib/exportData";
import type { Txn, TxnType } from "@/types";
import { createTransactionIndex, monthKeyOf, shiftMonth } from "./summary";
import { txnPage } from "./txnRows";

export type TypeFilter = "all" | TxnType;

/** 거래 화면의 달 · 필터 · 쪽 · 고른 거래와 저장. 탭을 옮겨도 유지된다. */
export function useTxnsPage() {
  const { all, upsert, remove } = useTransactions();
  const now = useToday();
  const [month, setMonth] = useState(() => monthKeyOf(now));
  const [type, setType] = useState<TypeFilter>("all");
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [activeId, setActiveId] = useState<Txn["id"] | null>(null);
  const [exportError, setExportError] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [savingMemo, setSavingMemo] = useState(false);
  // 거래를 바꿔도 실패한 입력을 다시 열 수 있도록 목록 화면에서 보존한다.
  const [failedMemos, setFailedMemos] = useState<Record<string, string>>({});
  const clearFailedMemo = (id: Txn["id"]) => {
    setFailedMemos((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const index = useMemo(() => createTransactionIndex(all), [all]);
  const query = q.trim().toLowerCase();
  const filtered = useMemo(() => index.filter(month, { type, cat, query }), [index, month, type, cat, query]);
  const view = useMemo(() => txnPage(filtered, page, activeId), [filtered, page, activeId]);

  // 필터·달이 바뀌면 첫 쪽으로.
  const resetFilters = () => { setType("all"); setCat("all"); setQ(""); setPage(0); };

  return {
    all, index, month, view,
    filters: { type, cat, q },
    filteredCount: filtered.length,
    today: toLocalYmd(now),
    yesterday: toLocalYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)),
    exportError, detailError, savingMemo,
    failedMemo: view.active ? failedMemos[view.active.id] : undefined,
    setPage, setActiveId, resetFilters,
    setType: (value: TypeFilter) => { setType(value); setPage(0); },
    setCat: (value: string) => { setCat(value); setPage(0); },
    setQ: (value: string) => { setQ(value); setPage(0); },
    changeMonth: (delta: number) => { setMonth((key) => shiftMonth(key, delta)); setActiveId(null); setPage(0); },
    /** 가져온 거래가 있는 달을 필터 없이 보인다. */
    showMonth: (key: string) => { setMonth(key); setActiveId(null); resetFilters(); },
    downloadCsv: () => {
      setExportError(false);
      try {
        triggerDownload(`dayflow-거래-${month}.csv`, buildTransactionsCsv(filtered, "monthly"), "text/csv");
      } catch {
        setExportError(true);
      }
    },
    saveMemo: async (txn: Txn, memo: string) => {
      setDetailError("");
      setSavingMemo(true);
      try {
        await upsert({ ...txn, memo, note: memo });
        clearFailedMemo(txn.id);
        return true;
      } catch (reason) {
        setFailedMemos((drafts) => ({ ...drafts, [txn.id]: memo }));
        setDetailError(saveFailure(reason, `${txn.label} 메모를 저장하지 못했어요. 다시 시도해 주세요.`));
        return false;
      } finally {
        setSavingMemo(false);
      }
    },
    removeTxn: async (txn: Txn) => {
      setDetailError("");
      try {
        await remove(txn.id);
        clearFailedMemo(txn.id);
        setActiveId((current) => (current === txn.id ? null : current));
      } catch {
        setDetailError(`${txn.label} 거래를 삭제하지 못했어요. 다시 시도해 주세요.`);
      }
    },
  };
}
