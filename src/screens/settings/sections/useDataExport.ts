import { useState } from "react";
import {
  buildFullExportJson,
  buildTransactionsCsv,
  exportFilename,
  loadLedgerSettings,
  triggerDownload,
} from "@/lib/exportData";
import { useAuth } from "@/data/auth";
import { useTransactions } from "@/data/transactions";
import { useEvents } from "@/data/events";
import { useMemos } from "@/data/memos";
import { useStickyNotes } from "@/data/sticky-notes";
import { useChecklist } from "@/data/checklist";
import { useSubscriptions } from "@/data/subscriptions";
import { usePinnedInfo } from "@/data/pinned-info";
import { useLedgerRules } from "@/data/LedgerProvider";
import { getDataSource, isCurrentRepository } from "@/data/source";
import { useRepositoryQuery } from "@/data/useRepositoryQuery";
import { useSavingsGoals } from "@/data/useSavingsGoals";
import { supabase } from "@/lib/supabase";

/** 거래 CSV 와 전체 기록 JSON 내려받기. */
export function useDataExport() {
  const { user } = useAuth();
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const txns = useTransactions();
  const events = useEvents();
  const memos = useMemos();
  const stickyNotes = useStickyNotes();
  const checklist = useChecklist();
  const subscriptions = useSubscriptions();
  const pinnedInfo = usePinnedInfo();
  const dailyLogRepo = getDataSource().dailyLog;
  const dailyLogs = useRepositoryQuery(dailyLogRepo);
  const ledger = useLedgerRules();
  const savings = useSavingsGoals();
  // 데모·미연결 모드의 규칙과 목표는 이 브라우저의 임시 목록이 전부다. 연결된 계정은 내보낼 때 새로 읽는다.
  const db = ledger.live ? supabase : null;

  const exportFile = (run: () => void) => {
    setExportError("");
    try {
      run();
    } catch {
      setExportError("다운로드를 시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  const exportLedgerCsv = () => exportFile(() => {
    const csv = buildTransactionsCsv(txns.all);
    triggerDownload(exportFilename("dayflow-ledger", "csv"), csv, "text/csv");
  });

  const queries = [txns, events, memos, stickyNotes, checklist, subscriptions, pinnedInfo, dailyLogs];
  const settingsReady = db ? !!user : !ledger.busy && !ledger.categories.busy && !savings.busy;
  const exportReady = settingsReady && queries.every((q) => !q.isLoading && q.status === "success");
  const loadFailed = queries.some((q) => q.status === "error");

  // 전체 도메인 데이터 → JSON 다운로드
  const exportAllJson = async () => {
    setExportError("");
    setExporting(true);
    try {
      const settings = db && user
        ? await loadLedgerSettings(db, user.id)
        : { ledgerRules: ledger.rules, categoryRules: ledger.categories.rules, savingsGoals: savings.goals };
      // 읽는 사이 계정이 바뀌었으면 이전 계정의 파일을 만들지 않는다.
      if (!isCurrentRepository(dailyLogRepo)) return;
      exportFile(() => {
        const json = buildFullExportJson({
          transactions: txns.all,
          events: events.data,
          memos: memos.all,
          stickyNotes: stickyNotes.data,
          checklist: checklist.data,
          subscriptions: subscriptions.all,
          pinnedInfo: pinnedInfo.data,
          dailyLogs: dailyLogs.data,
          ...settings,
        });
        triggerDownload(exportFilename("dayflow-export", "json"), json, "application/json");
      });
    } catch {
      setExportError("일부 기록을 불러오지 못해 파일을 만들지 않았어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setExporting(false);
    }
  };

  return {
    csvReady: !txns.isLoading && txns.status === "success",
    jsonReady: exportReady,
    exporting,
    error: loadFailed
      ? "일부 기록을 불러오지 못했어요. 페이지를 새로고침하고 다시 시도해 주세요."
      : exportError,
    exportCsv: exportLedgerCsv,
    exportJson: () => void exportAllJson(),
  };
}

export type DataExport = ReturnType<typeof useDataExport>;
