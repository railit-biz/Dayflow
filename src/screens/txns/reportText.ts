import { formatAmount } from "@/lib/format";
import type { monthlyReport } from "@/lib/monthly-report";

export type MonthlyReportData = NonNullable<ReturnType<typeof monthlyReport>>;

/** 소비 리포트에 적을 문장과 항목. month 와 currentMonth 는 YYYY-MM. */
export function reportText(report: MonthlyReportData, month: string, currentMonth: string) {
  const { delta, increase, partial } = report;
  const comparison = month === currentMonth ? "지난달 같은 기간" : "지난달";
  return {
    title: `${Number(month.slice(5))}월 소비 리포트`,
    /** 무엇과 비교했는지. 비교표에서도 쓴다. */
    comparison,
    headline: delta === null ? "지난달 비교 기록이 없어요." : delta === 0 ? `${comparison}과 지출이 같아요.` :
      `${comparison}보다 ${formatAmount(Math.abs(delta))} ${delta > 0 ? "더" : "덜"} 썼어요.`,
    detail: increase && `${increase.cat} 분류가 가장 많이 늘었어요 (+${formatAmount(increase.amount)}).`,
    metrics: [
      { label: "무지출", value: `${report.noSpend}일` },
      { label: "구독 지출 비중", value: `${report.subscriptionPct}%` },
      { label: partial ? "월말 예상 수지" : "월 수지", value: formatAmount(report.projectedNet) },
    ],
    note: partial ? `1~${report.elapsed}일 기록 기준 · 현재 수입에서 하루 평균 지출을 한 달치로 환산해 뺐어요.` : null,
  };
}
