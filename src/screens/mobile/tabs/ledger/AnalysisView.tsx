import { useMemo } from "react";
import { Icon } from "@/components/Icon";
import { Notice, TextLink } from "@/components/ui";
import { toLocalYm, toLocalYmd } from "@/lib/date";
import { monthlyReport } from "@/lib/monthly-report";
import { reportText } from "@/screens/txns/reportText";
import { CANDIDATES_ID, txnTabHref } from "@/screens/txns/txnTabs";
import { useAnnualReport } from "@/screens/txns/useAnnualReport";
import { useDeepAnalysis } from "@/screens/txns/useDeepAnalysis";
import { usePaymentCandidates } from "@/screens/txns/usePaymentCandidates";
import type { Txn } from "@/types";
import { monthCategories, monthTrend, type MonthSummaryView } from "../ledgerSummary";
import { CategoryCard } from "./CategoryCard";
import { DeepAnalysis, ProTeaser } from "./DeepAnalysis";
import { ReportCard } from "./ReportCard";
import { TrendCard } from "./TrendCard";

interface AnalysisViewProps {
  rows: readonly Txn[];
  today: Date;
  summary: MonthSummaryView;
  onUpgrade?: () => void;
}

export function AnalysisView({ rows, today, summary, onUpgrade }: AnalysisViewProps) {
  const { view } = useDeepAnalysis();
  const payments = usePaymentCandidates(rows);
  const month = toLocalYm(today);
  const report = useMemo(() => monthlyReport(rows, month, today), [rows, month, today]);
  const text = report && reportText(report, month, month);
  const categories = useMemo(() => monthCategories(rows, today), [rows, today]);
  const trend = useMemo(() => monthTrend(rows, today), [rows, today]);
  return (
    <>
      <ReportCard summary={summary} report={text} />
      <CategoryCard {...categories} />
      <TrendCard trend={trend} summary={summary} />
      {payments.available && <CandidateNotice count={payments.candidates.length} />}
      {view === "free" && <ProTeaser onUpgrade={onUpgrade} />}
      {view === "pro" && <ProAnalysis rows={rows} today={toLocalYmd(today)} comparison={report?.comparison ?? []}
        potential={report?.potential ?? 0} base={text?.comparison ?? "지난달 같은 기간"} />}
    </>
  );
}

export function CandidateNotice({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Notice icon={<Icon name="repeat" size={18} />}
      action={<TextLink href={`${txnTabHref("auto")}#${CANDIDATES_ID}`} aria-label="정기결제 후보 확인하기">확인하기</TextLink>}>
      정기결제 후보 {count}건
    </Notice>
  );
}

interface ProAnalysisProps {
  rows: readonly Txn[];
  today: string;
  comparison: Parameters<typeof DeepAnalysis>[0]["comparison"];
  potential: number;
  base: string;
}

function ProAnalysis({ rows, today, ...comparison }: ProAnalysisProps) {
  const { report, onPrevious, onNext } = useAnnualReport(rows, today);
  return <DeepAnalysis {...comparison} annual={report} onPreviousYear={onPrevious} onNextYear={onNext} />;
}
