import { Desk, StickyPaper } from "@/components/Paper";
import { Icon } from "@/components/Icon";
import { Amount, Badge, Card, ProgressBar } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { upcomingDayLabel } from "@/lib/day-label";
import { SAMPLE_CATEGORIES, SAMPLE_MONTH, SAMPLE_STICKIES, SAMPLE_TODAY, SAMPLE_UPCOMING } from "./sample";
import s from "./SamplePreview.module.css";

// 예시 데이터로 그린 앱 화면 조각. 누를 수 있는 것은 없다. 예시라는 설명은 감싸는 figure 가 단다.

/** 홈의 예산 카드. phone 은 휴대폰 그림 안의 짧은 판이다. */
function SampleBudget({ phone = false }: { phone?: boolean }) {
  const m = SAMPLE_MONTH;
  return (
    <Card padding={phone ? "sm" : "md"} className={cx(s.budget, phone && s.phoneCard)}>
      <div className={s.split}>
        <b className={s.cardTitle}>{m.month}월 예산</b>
        <Badge tone="highlight">월급일까지 D-{m.daysToPayday}</Badge>
      </div>
      <div className={s.numbers}>
        <div>
          <p className={s.label}>남은 예산</p>
          <Amount value={m.remaining} size={phone ? "2xl" : "hero"} className={cx(!phone && s.remaining)} />
        </div>
        {!phone && (
          <div className={s.wide}>
            <p className={s.label}>오늘의 예산</p>
            <Amount value={m.perDay} size="xl" />
            <p className={s.note}>예정 구독료 <Amount value={m.reserved} /> 제외</p>
          </div>
        )}
      </div>
      <ProgressBar
        value={m.usedPercent}
        marker={m.monthPercent}
        label={`예산 ${m.budget.toLocaleString("ko-KR")}원 중 ${m.usedPercent}% 사용, 이번 달은 ${m.monthPercent}% 지났어요`}
      />
      <div className={cx(s.split, s.label)}>
        <span>쓴 돈 <Amount value={m.expense} className={s.strong} /> · {m.usedPercent}%</span>
        {!phone && <span>예산 <Amount value={m.budget} className={s.plain} /></span>}
      </div>
      {!phone && (
        <div className={cx(s.wide, s.categories)}>
          <p className={s.caption}>어디에 썼나</p>
          <SampleCategories />
        </div>
      )}
    </Card>
  );
}

/** 지출이 많은 분류. 막대는 가장 큰 분류를 기준으로 한 길이다. 체험의 지출 탭도 쓴다. */
export function SampleCategories() {
  const max = Math.max(...SAMPLE_CATEGORIES.map((item) => item.amount));
  return (
    <ul className={s.categoryList} aria-label="지출이 많은 분류">
      {SAMPLE_CATEGORIES.map((item) => (
        <li key={item.name} className={s.category}>
          <span>{item.name}</span>
          <span aria-hidden="true" className={s.categoryBar} style={{ width: `${(item.amount / max) * 100}%` }} />
          <Amount value={item.amount} className={s.categoryAmount} />
        </li>
      ))}
    </ul>
  );
}

function SampleStickies({ count, className }: { count: number; className?: string }) {
  return (
    <ul className={cx(s.stickies, className)}>
      {SAMPLE_STICKIES.slice(0, count).map((note) => (
        <li key={note.title}>
          <StickyPaper color={note.color} className={s.sticky}>
            <b className={s.cardTitle}>{note.title}</b>
            <p>{note.lines.map((line) => <span key={line} className={s.line}>{line} </span>)}</p>
          </StickyPaper>
        </li>
      ))}
    </ul>
  );
}

/** 첫 화면의 홈 예시 */
export function HomePreview() {
  return (
    <figure className={s.home}>
      <Desk className={s.desk}>
        <SampleBudget />
        <SampleStickies count={3} className={s.deskStickies} />
      </Desk>
      <figcaption className={s.note}>Dayflow 홈 화면의 일부예요. 예시 데이터로 그렸어요.</figcaption>
    </figure>
  );
}

const TABS = [["홈", "home"], ["거래", "receipt"], ["", "plus"], ["캘린더", "cal"], ["메모", "note"]] as const;

/** 미리보기의 휴대폰 화면 */
export function PhonePreview() {
  return (
    <div className={s.phone}>
      <div className={s.phoneBody}>
        <div>
          <p className={s.label}>12월 23일 수요일</p>
          <p className={s.phoneTitle}>민지님, 예산 안쪽이에요</p>
        </div>
        <SampleBudget phone />
        <Card padding="sm" className={cx(s.phoneCard, s.upcoming)}>
          <b className={s.cardTitle}>다가오는 일</b>
          <ul className={s.upcomingList}>
            {SAMPLE_UPCOMING.map((item) => (
              <li key={item.title} className={s.upcomingRow}>
                <span className={s.upcomingDate}>{upcomingDayLabel(item.date, SAMPLE_TODAY)}</span>
                <Badge>{item.kind}</Badge>
                <span className={s.upcomingTitle}>{item.title}</span>
                <span className={s.label}>{"time" in item ? item.time : <Amount value={item.amount} className={s.plain} />}</span>
              </li>
            ))}
          </ul>
        </Card>
        <SampleStickies count={1} />
      </div>
      {/* 탭바는 그림이다 */}
      <div className={s.tabbar} aria-hidden="true">
        {TABS.map(([label, icon], index) => (
          <span key={icon} className={cx(s.tab, index === 0 && s.tabOn, !label && s.tabAdd)}>
            <Icon name={icon} size={20} />{label}
          </span>
        ))}
      </div>
    </div>
  );
}
