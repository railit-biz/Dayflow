import { Amount, Badge, Button, Card, EmptyState, Marker, ProgressBar } from "@/components/ui";
import type { ProgressTone } from "@/components/ui";
import type { BudgetTone, HomeBudget } from "@/lib/home-budget";
import styles from "./BudgetHero.module.css";

/** Topbar 제목. 거래가 없거나 예산을 알 수 없으면 undefined (Topbar 기본 문구). */
export function budgetHeadline(b: HomeBudget): string | undefined {
  if (b.tone === "ok") return "이번 달은 예산 안쪽이에요";
  if (b.tone === "tight") return "예산이 얼마 안 남았어요";
  if (b.tone === "over") return b.remaining === 0 ? "이번 달 예산을 다 썼어요" : "이번 달 예산을 넘었어요";
  return undefined;
}

const BAR_TONE: Record<BudgetTone, ProgressTone> = { empty: "normal", noIncome: "normal", ok: "normal", tight: "near", over: "over" };

export interface BudgetHeroProps {
  budget: HomeBudget;
  /** 이번 달 경과율(%). 쓴 돈과 예산이 이번 달 기준이라 막대의 "오늘" 도 이번 달로 맞춘다. */
  monthPct: number;
  /** 빠른 기록(거래 추가) 모달 열기 */
  onAdd: () => void;
}

export function BudgetHero({ budget: b, monthPct, onAdd }: BudgetHeroProps) {
  const heading = `${b.month}월 예산`;
  const ddayLabel =
    b.daysToPayday === 0
      ? b.paydayKnown
        ? "오늘 월급날"
        : "오늘 말일"
      : `${b.paydayKnown ? "월급일까지" : "월말까지"} D-${b.daysToPayday}`;

  if (b.tone === "empty") {
    return (
      <Card as="section" heading={heading} className={styles.hero}>
        <EmptyState
          title="이번 달 기록이 아직 없어요"
          description="위의 빠른 기록에 '점심 9500'처럼 한 줄로 적어 보세요."
          action={
            <Button variant="primary" size="sm" onClick={onAdd}>
              기록하기
            </Button>
          }
        />
      </Card>
    );
  }

  const hasBudget = b.tone !== "noIncome";
  const maxCat = b.categories[0]?.amount ?? 0;

  return (
    <Card
      as="section"
      heading={heading}
      actions={<Badge tone="highlight">{ddayLabel}</Badge>}
      className={styles.hero}
    >
      <div className={styles.headline}>
        <div className={styles.main}>
          <p className={styles.label}>{hasBudget ? "남은 예산" : "이번 달 지출"}</p>
          <p className={styles.big}>
            <Marker>
              <Amount value={hasBudget ? b.remaining : b.expense} className={styles.mainAmount} />
            </Marker>
          </p>
        </div>
        {hasBudget &&
          (b.remaining > 0 ? (
            <div className={styles.aside}>
              <p className={styles.label}>오늘의 예산</p>
              <p className={styles.perDay}><Amount value={b.perDay} size="xl" /></p>
              {b.reserved > 0 && (
                <p className={styles.excluded}>예정 구독료 <Amount value={b.reserved} className={styles.plain} /> 제외</p>
              )}
            </div>
          ) : b.remaining === 0 ? (
            <p className={`${styles.aside} ${styles.asideText}`}>예산을 다 썼어요</p>
          ) : (
            <p className={`${styles.aside} ${styles.asideText} ${styles.asideOver}`}>
              예산을 <b><Amount value={Math.abs(b.remaining)} /></b> 넘었어요
            </p>
          ))}
      </div>

      {hasBudget ? (
        <div className={styles.meter}>
          <div className={styles.todayRow} aria-hidden="true">
            <span
              className={styles.todayLabel}
              style={{ left: `clamp(48px, ${monthPct}%, calc(100% - 48px))` }}
            >
              오늘 · 이번 달 {monthPct}%
            </span>
          </div>
          <ProgressBar
            value={b.usedPct}
            marker={monthPct}
            tone={BAR_TONE[b.tone]}
            label={`예산 ${b.budget.toLocaleString("ko-KR")}원 중 ${b.usedPct}% 사용, 이번 달은 ${monthPct}% 지났어요`}
          />
          <div className={styles.meterLegend}>
            <span>
              쓴 돈 <b><Amount value={b.expense} /></b> · {b.usedPct}%
            </span>
            <span>
              예산 <Amount value={b.budget} className={styles.plain} />
            </span>
          </div>
        </div>
      ) : (
        <div className={styles.notice}>
          <p>이번 달 급여 입금을 기록하면 남은 예산과 하루에 쓸 수 있는 금액을 알려드려요.</p>
          <Button variant="secondary" size="sm" onClick={onAdd}>
            급여 기록하기
          </Button>
        </div>
      )}

      <div className={styles.split}>
        <div className={styles.cats}>
          <h3 className={styles.subHeading}>어디에 썼나</h3>
          {b.categories.length === 0 ? (
            <p className={styles.muted}>이번 달 지출이 아직 없어요.</p>
          ) : (
            <ul className={styles.catList}>
              {b.categories.map((c) => (
                <li key={c.cat} className={styles.catRow}>
                  <span className={styles.catName}>{c.cat}</span>
                  <span className={styles.catTrack} aria-hidden="true">
                    <span
                      className={styles.catBar}
                      style={{ width: `${maxCat > 0 ? Math.max(2, (c.amount / maxCat) * 100) : 0}%` }}
                    />
                  </span>
                  <Amount value={c.amount} className={styles.catAmount} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.summary}>
          <h3 className={styles.subHeading}>이번 달 요약</h3>
          <dl className={styles.summaryList}>
            <div className={styles.summaryRow}>
              <dt>수입</dt>
              <dd>
                <Amount value={b.inflow} type={b.inflow > 0 ? "in" : undefined} size="lg" className={b.inflow > 0 ? undefined : styles.zero} />
              </dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>지출</dt>
              <dd>
                <Amount value={b.expense} type="out" size="lg" />
              </dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>고정비 <span className={styles.basis}>구독 월 환산</span></dt>
              <dd>
                <Amount value={b.fixedCost} />
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Card>
  );
}
