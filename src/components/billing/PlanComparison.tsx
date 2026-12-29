import { Icon } from "@/components/Icon";
import { Table } from "@/components/ui";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { PLAN_FEATURES } from "./planFeatures";
import styles from "./PlanComparison.module.css";

export interface PlanComparisonProps {
  /** wide: PC 설정(Pro 칸에 설명) · compact: 모바일 시트(짧은 값과 체크) */
  layout?: "wide" | "compact";
  /** 무료 계정이라고 확인됐을 때만 true. 머리에 "이용 중"을 붙인다. */
  onFree?: boolean;
}

/** 무료·Pro 비교표. 바깥 카드와 제목은 부르는 쪽이 그린다. */
export function PlanComparison({ layout = "wide", onFree = false }: PlanComparisonProps) {
  const compact = layout === "compact";
  return (
    <Table caption="무료와 Pro 비교" compact edge={compact ? "none" : "card"} minWidth={compact ? undefined : 520}
      className={compact ? styles.compact : styles.wide}>
      <thead>
        <tr>
          <th scope="col">기능</th>
          <th scope="col">무료{onFree && " · 이용 중"}</th>
          <th scope="col">Pro</th>
        </tr>
      </thead>
      <tbody>
        {PLAN_FEATURES.map((feature) => (
          <tr key={feature.name}>
            <th scope="row">{feature.name}</th>
            <td className={styles.free}>{feature.free ?? <Missing />}</td>
            <td className={styles.pro}>{compact ? feature.proShort ?? <Included /> : feature.pro}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

const Missing = () => (
  <>
    <span aria-hidden="true">—</span>
    <span className={accessibility.visuallyHidden}>없음</span>
  </>
);

const Included = () => (
  <>
    <Icon name="check" size={16} />
    <span className={accessibility.visuallyHidden}>사용 가능</span>
  </>
);
