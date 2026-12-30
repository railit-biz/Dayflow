import { Desk } from "@/components/Paper";
import { Amount, Card, Table } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { dayLabel } from "@/lib/day-label";
import { SAMPLE_MONTH, SAMPLE_TODAY, SAMPLE_TXNS } from "./sample";
import { PhonePreview } from "./SamplePreview";
import { SectionHead } from "./SectionHead";
import s from "./Gallery.module.css";

export function Gallery() {
  return (
    <section id="gallery" aria-labelledby="gallery-title">
      <SectionHead id="gallery-title" title="화면이 곧 책상이에요.">
        스티커 메모 — 종이에 쓰던 그 감각을 디지털로 옮겼어요. 아래는 예시 데이터로 그린 화면이에요.
      </SectionHead>
      <div className={s.gallery}>
        <figure className={s.figure}>
          <Desk className={cx(s.desk, s.tableDesk)}>
            <LedgerTable />
            <LedgerList />
          </Desk>
          <figcaption>
            <b className={s.name}>이번 달 가계부</b>
            <p><b>한 줄 입력</b>이면 끝. 분류별 합계와 월별 추이는 따로 정리하지 않아도 바로 볼 수 있어요.</p>
          </figcaption>
        </figure>
        <figure className={s.figure}>
          <Desk className={s.desk}><PhonePreview /></Desk>
          <figcaption>
            <b className={s.name}>들고 다니는 책상</b>
            <p>휴대폰 브라우저로 접속하면 모바일 화면으로 바뀌어요.</p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

const TITLE = `${SAMPLE_MONTH.month}월 거래`;

/** 641px 부터 보이는 표 */
function LedgerTable() {
  const totals = [
    { label: "수입", amount: <Amount value={SAMPLE_MONTH.income} type="in" size="lg" /> },
    { label: "지출", amount: <Amount value={SAMPLE_MONTH.expense} type="out" size="lg" /> },
    { label: "남은 돈", amount: <Amount value={SAMPLE_MONTH.left} size="lg" /> },
  ];
  return (
    <Card padding="none" className={s.table}>
      <div className={s.head}>
        <b className={s.name}>{TITLE}</b>
        <span className={s.muted}>{SAMPLE_MONTH.txnCount}건</span>
      </div>
      <dl className={s.totals}>
        {totals.map((item) => (
          <div key={item.label}>
            <dt className={s.muted}>{item.label}</dt>
            <dd>{item.amount}</dd>
          </div>
        ))}
      </dl>
      <Table caption={`${TITLE} 예시`} minWidth={520} edge="card">
        <colgroup>
          <col style={{ width: "20%" }} />
          <col style={{ width: "43%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "24%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">날짜</th>
            <th scope="col">내역</th>
            <th scope="col">분류</th>
            <th scope="col" data-align="end">금액</th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_TXNS.map((txn, index) => {
            const repeated = SAMPLE_TXNS[index - 1]?.date === txn.date;
            return (
              <tr key={txn.label}>
                {/* 같은 날은 첫 줄에만 보이고, 낭독에는 줄마다 남긴다 */}
                <td className={s.date}>
                  <span className={repeated ? accessibility.visuallyHidden : undefined}>{dayLabel(txn.date, SAMPLE_TODAY)}</span>
                </td>
                <th scope="row">{txn.label}{txn.note && <span className={s.note}> {txn.note}</span>}</th>
                <td>{txn.category}</td>
                <td data-align="end"><Amount value={txn.amount} type={txn.type} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** 640px 까지 표 대신 보이는 짧은 목록 */
function LedgerList() {
  return (
    <Card padding="sm" className={s.list}>
      <div className={s.listHead}>
        <b className={s.name}>{TITLE}</b>
        <span className={s.muted}>남은 돈 <Amount value={SAMPLE_MONTH.left} className={s.strong} /></span>
      </div>
      <ul className={s.rows}>
        {SAMPLE_TXNS.filter((txn) => txn.brief).map((txn) => (
          <li key={txn.label} className={s.row}>
            <span className={s.rowMain}>
              <span className={s.strong}>{txn.label}</span>
              <span className={s.muted}>{dayLabel(txn.date, SAMPLE_TODAY)} · {txn.category}</span>
            </span>
            <Amount value={txn.amount} type={txn.type} className={s.rowAmount} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
