import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, formatAmount, Row, RowList, Table } from "@/components/ui";
import type { MonthlyReportData } from "@/screens/txns/reportText";
import type { AnnualView } from "@/screens/txns/useAnnualReport";
import { proAction } from "./proAction";
import styles from "./analysis.module.css";

const COMPARISON = "분류별 지출 비교 · 절약 가능액";
const ANNUAL = "연간 분석";

/** 무료 사용자에게 보이는 두 줄. 누르면 Pro 안내로 간다. */
export function ProTeaser({ onUpgrade }: { onUpgrade?: () => void }) {
  return (
    <Card padding="none" className={styles.clip}>
      <RowList aria-label="Pro 분석">
        {[
          [COMPARISON, "분류별로 지출이 얼마나 변했는지와 절약 가능액을 확인할 수 있어요."],
          [ANNUAL, "한 해의 월별 수입·지출과 연간 수지를 비교할 수 있어요."],
        ].map(([title, text]) => (
          <li key={title}>
            <Row {...proAction(onUpgrade)} height={68} trailing={<Icon name="chevronRight" size={16} />}
              title={<span className={styles.feature}>
                <b>{title} <Badge>Pro</Badge></b>
                <span>{text}</span>
              </span>} />
          </li>
        ))}
      </RowList>
    </Card>
  );
}

interface DeepAnalysisProps {
  comparison: MonthlyReportData["comparison"];
  potential: number;
  /** "지난달 같은 기간" */
  base: string;
  annual: AnnualView;
  onPreviousYear: () => void;
  onNextYear: () => void;
  /** 처음부터 펼쳐 둘지. 펼친 상태는 저장하지 않는다. */
  initialOpen?: boolean;
}

/** Pro — 줄을 누르면 그 자리에서 비교표와 연간 표가 펼쳐진다. */
export function DeepAnalysis({ comparison, potential, base, annual, onPreviousYear, onNextYear, initialOpen }: DeepAnalysisProps) {
  return (
    <Card padding="none" className={styles.clip}>
      <RowList aria-label="Pro 분석">
        <Fold title={COMPARISON} initialOpen={initialOpen}>
          {comparison.length === 0 ? <p className={styles.note}>비교할 지출 기록이 부족해요.</p> : <>
            <p className={styles.result}>절약 가능액 <b>{formatAmount(potential)}</b></p>
            <p className={styles.note}>카페·쇼핑·여가·외식 중 {base}에도 기록이 있는 분류의 증가분을 줄인다고 가정했어요.</p>
            <Table caption={`${base}과 비교 · 지출 증가액 순`} compact edge="none" className={styles.comparison}>
              <thead>
                <tr>
                  <th scope="col">분류</th>
                  <th scope="col" data-align="end">전월</th>
                  <th scope="col" data-align="end">당월</th>
                  <th scope="col" data-align="end">증감</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.cat}>
                    <th scope="row">{row.cat}</th>
                    <td data-align="end">{formatAmount(row.previous)}</td>
                    <td data-align="end">{formatAmount(row.current)}</td>
                    <td data-align="end" className={row.delta > 0 ? styles.rise : undefined}>
                      {formatAmount(row.delta, { signed: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </>}
        </Fold>
        <Fold title={ANNUAL} initialOpen={initialOpen}>
          <div className={styles.years}>
            <Button disabled={!annual.canPrevious} onClick={onPreviousYear}>이전 해</Button>
            <Button disabled={!annual.canNext} onClick={onNextYear}>다음 해</Button>
          </div>
          <p className={styles.result} aria-live="polite">{annual.year}년 수지 <b>{formatAmount(annual.net)}</b></p>
          <p className={styles.note}>수입 {formatAmount(annual.income)} · 지출 {formatAmount(annual.expense)}</p>
          <Table caption={`${annual.year}년 월별 수입과 지출`} compact edge="none" className={styles.annual}>
            <thead>
              <tr>
                <th scope="col">월</th>
                <th scope="col" data-align="end">수입</th>
                <th scope="col" data-align="end">지출</th>
              </tr>
            </thead>
            <tbody>
              {annual.months.map((item) => (
                <tr key={item.month}>
                  <th scope="row">{item.month}월</th>
                  <td data-align="end">{formatAmount(item.income)}</td>
                  <td data-align="end">
                    {formatAmount(item.expense)}
                    <span className={styles.track} aria-hidden="true">
                      <i style={{ width: `${(item.expense / annual.maxExpense) * 100}%` }} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Fold>
      </RowList>
    </Card>
  );
}

function Fold({ title, initialOpen = false, children }: { title: string; initialOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initialOpen);
  const id = useId();
  return (
    <li>
      <Row height={56} title={<b className={styles.foldTitle}>{title}</b>} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)} trailing={<Icon name={open ? "chevronUp" : "chevronDown"} size={16} />} />
      {open && <div id={id} className={styles.fold}>{children}</div>}
    </li>
  );
}
