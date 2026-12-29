import { Icon } from "@/components/Icon";
import { Badge, Button, Card } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { PRO_HREF } from "./txnTabs";
import styles from "./TxnsAnalysis.module.css";

const FEATURES = [
  { icon: "tag", title: "분류별 지출 비교 · 절약 가능액", text: "Pro에서는 분류별로 지출이 얼마나 변했는지와 절약 가능액을 확인할 수 있어요." },
  { icon: "cal", title: "연간 분석", text: "Pro에서는 한 해의 월별 수입·지출과 연간 수지를 비교할 수 있어요." },
];

/** 무료 사용자에게 보이는 Pro 분석 안내. offer 는 "3일 무료 체험 · 월 ₩3,900" 같은 조건 한 줄. */
export function DeepAnalysisCard({ offer }: { offer: string }) {
  return (
    <Card as="section" heading="더 깊은 분석" actions={<Badge>Pro</Badge>} className={cx(styles.narrow, styles.column)}>
      <ul className={styles.features}>
        {FEATURES.map((item) => (
          <li key={item.title}>
            <Icon name={item.icon} />
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className={styles.offer}>
        <Button block href={PRO_HREF}>Pro 살펴보기</Button>
        <p>{offer}</p>
      </div>
    </Card>
  );
}
