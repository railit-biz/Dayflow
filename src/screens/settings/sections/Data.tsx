"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "@/screens/settings/SettingsPage.module.css";
import { SettingRow } from "@/screens/settings/SettingRow";
import { ToggleSwitch } from "@/screens/settings/ToggleSwitch";
import { DeleteAccountModal } from "@/screens/settings/DeleteAccountModal";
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
import { Button } from "@/components/ui";

export const DataSection = () => {
  const router = useRouter();
  const { status, user } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const authed = status === "authed";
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

  return (
    <>
      <div className={styles.group}>
        <h3>백업 · 내보내기</h3>
        <SettingRow label="자동 백업" sub="매일 자정 클라우드에 저장" comingSoon>
          <ToggleSwitch label="자동 백업" on={false} />
        </SettingRow>
        <SettingRow label="거래 내역 내보내기" sub="CSV 형식 · 전체 기간">
          <Button
            onClick={exportLedgerCsv}
            disabled={txns.isLoading || txns.status !== "success"}
          >
            다운로드
          </Button>
        </SettingRow>
        <SettingRow label="주요 기록 내보내기" sub="JSON 형식 · 거래, 일정, 메모, 스티커, 할 일, 구독, 고정 정보, 오늘의 한 줄, 예산·반복 거래, 자동 분류, 저축 목표">
          <Button onClick={() => void exportAllJson()} disabled={!exportReady || exporting}>
            {exporting ? "준비 중…" : "다운로드"}
          </Button>
        </SettingRow>
        {(loadFailed || exportError) && (
          <p className={`${styles.status} ${styles.error}`} role="alert">
            {loadFailed
              ? "일부 기록을 불러오지 못했어요. 페이지를 새로고침하고 다시 시도해 주세요."
              : exportError}
          </p>
        )}
      </div>
      <div className={`${styles.group} ${styles.danger}`}>
        <h3>위험 구역</h3>
        <SettingRow label="모든 메모 삭제" sub="복구할 수 없어요" comingSoon>
          <Button variant="danger" size="sm">
            삭제
          </Button>
        </SettingRow>
        <SettingRow label="계정 삭제" sub="모든 데이터가 영구 삭제돼요">
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            disabled={!authed}
            title={authed ? undefined : "로그인 후 이용할 수 있어요."}
          >
            계정 삭제
          </Button>
        </SettingRow>
      </div>

      {deleteOpen && (
        <DeleteAccountModal
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.replace("/")}
        />
      )}
    </>
  );
};
