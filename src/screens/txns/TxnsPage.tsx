"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Button, Notice, PageHeader, SegmentedNav } from "@/components/ui";
import type { Txn, TxnDraft } from "@/types";
import { MonthNavigation } from "@/screens/calendar/MonthNavigation";
import { LedgerErrorNotice, OverBudgetNotice, PaymentNotice } from "./LedgerNotices";
import { TransactionImport } from "./LazyTransactionImport";
import { monthLabel } from "./summary";
import { AutoTab } from "./tabs/AutoTab";
import { BudgetTab } from "./tabs/BudgetTab";
import { GoalsTab } from "./tabs/GoalsTab";
import { TxnDetail } from "./TxnDetail";
import { TxnFilters } from "./TxnFilters";
import { TxnList } from "./TxnList";
import { TxnsAnalysis } from "./TxnsAnalysis";
import { TxnsSummary } from "./TxnsSummary";
import { parseTxnTab, TXN_TABS, txnTabHref } from "./txnTabs";
import { useBudgetRows } from "./useBudgetRows";
import { usePaymentCandidates } from "./usePaymentCandidates";
import { useTxnsPage } from "./useTxnsPage";
import styles from "./TxnsPage.module.css";

// ============================================================
// 거래(PC) — 제목 + 월 이동 + 액션 → 탭 다섯 개(?tab=) → 탭 내용.
// 월 이동과 CSV 내보내기는 고른 달을 따르는 내역·분석 탭에만 있다.
// 달·필터·쪽은 여기 남아 탭을 옮겨도 유지된다.
// ============================================================

interface TxnsPageProps {
  onAdd?: (prefill?: TxnDraft) => void;
  onEditTxn?: (txn: Txn) => void;
}

export function TxnsPage({ onAdd, onEditTxn }: TxnsPageProps) {
  const router = useRouter();
  const tab = parseTxnTab(useSearchParams().get("tab"));
  const page = useTxnsPage();
  const { all, index, month } = page;
  const [importOpen, setImportOpen] = useState(false);
  const period = monthLabel(month);
  const monthly = tab === "list" || tab === "analysis";

  const showImportedMonth = (imported: string) => {
    page.showMonth(imported);
    if (tab !== "list") router.push(txnTabHref("list"));
  };

  return (
    <div data-screen-label="07 거래" className={styles.page}>
      {page.exportError && <Notice tone="alert" role="alert" icon={<Icon name="alert" />}>
        CSV 파일을 내려받지 못했어요. 다시 시도해 주세요.
      </Notice>}
      {page.detailError && <Notice tone="alert" role="alert" icon={<Icon name="alert" />}>{page.detailError}</Notice>}
      <PageHeader
        title="거래"
        actions={
          <>
            {monthly && <Button onClick={page.downloadCsv} disabled={page.filteredCount === 0}>
              <Icon name="download" size={16} />
              CSV 내보내기
            </Button>}
            <Button onClick={() => setImportOpen(true)} aria-haspopup="dialog">
              <Icon name="upload" size={16} />
              거래 가져오기
            </Button>
            <Button variant="primary" onClick={() => onAdd?.()} aria-haspopup="dialog">
              <Icon name="plus" size={16} />
              기록 추가
            </Button>
          </>
        }
      >
        {monthly && <MonthNavigation label={period} onPrevious={() => page.changeMonth(-1)} onNext={() => page.changeMonth(1)} />}
      </PageHeader>
      <SegmentedNav aria-label="거래 보기"
        items={TXN_TABS.map(({ value, label, href }) => ({ label, href, current: value === tab }))} />

      {monthly &&
        <TxnsSummary period={period} {...index.totals(month)} count={index.monthRows(month).length} />}
      {tab === "list" && <ListTab page={page} period={period} onAdd={onAdd} onEditTxn={onEditTxn} />}
      {tab === "analysis" && <TxnsAnalysis index={index} rows={all} month={month} />}
      {tab === "budget" && <BudgetTab rows={all} />}
      {tab === "goals" && <GoalsTab />}
      {tab === "auto" && <AutoTab rows={all} />}
      {importOpen && (
        <TransactionImport onClose={() => setImportOpen(false)} onImported={showImportedMonth} />
      )}
    </div>
  );
}

interface ListTabProps extends TxnsPageProps {
  page: ReturnType<typeof useTxnsPage>;
  period: string;
}

function ListTab({ page, period, onAdd, onEditTxn }: ListTabProps) {
  const { index, month, view } = page;
  const budget = useBudgetRows(page.all);
  const payments = usePaymentCandidates(page.all);
  const listArea = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  return (
    <>
      {/* 예산은 이번 달 것이라 다른 달을 볼 때는 알리지 않는다. */}
      {month === budget.month && <OverBudgetNotice over={budget.over} linked />}
      <LedgerErrorNotice error={budget.error} busy={budget.busy} onRetry={budget.retry} />
      {payments.available && <PaymentNotice count={payments.candidates.length} />}
      <div ref={listArea} tabIndex={-1} role="group" aria-label="거래 내역" className={styles.layout}>
        <TxnList period={period} view={view} hasMonthTxns={index.monthRows(month).length > 0}
          today={page.today} yesterday={page.yesterday}
          filters={
            <TxnFilters {...page.filters} categories={index.categories} searchRef={searchInput}
              onType={page.setType} onCat={page.setCat} onQuery={page.setQ}
              onClearQuery={() => { searchInput.current?.focus(); page.setQ(""); }} />
          }
          onSelect={page.setActiveId} onPage={page.setPage} onAdd={onAdd && (() => onAdd())}
          onReset={() => { page.resetFilters(); searchInput.current?.focus(); }} />
        <TxnDetail key={view.active?.id ?? "none"} txn={view.active} today={page.today} onAdd={onAdd} onEdit={onEditTxn}
          savingMemo={page.savingMemo} failedMemo={page.failedMemo} onSaveMemo={page.saveMemo}
          onDelete={(txn) => {
            // 지운 거래의 상세 카드가 사라지므로 목록으로 포커스를 옮긴다.
            listArea.current?.focus({ preventScroll: true });
            return page.removeTxn(txn);
          }} />
      </div>
    </>
  );
}
