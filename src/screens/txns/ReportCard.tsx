import { Card } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { reportText } from "./reportText";
import styles from "./TxnsAnalysis.module.css";

export function ReportCard({ title, headline, detail, metrics, note }: ReturnType<typeof reportText>) {
  return (
    <Card as="section" heading={title} className={cx(styles.narrow, styles.column)}>
      <p className={styles.headline}>{headline}</p>
      {detail && <p className={styles.detail}>{detail}</p>}
      <dl className={styles.metrics}>
        {metrics.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
      </dl>
      {note && <p className={styles.note}>{note}</p>}
    </Card>
  );
}
