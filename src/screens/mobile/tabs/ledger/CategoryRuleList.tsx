import type { ReactNode, Ref } from "react";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import type { ListState } from "@/screens/txns/ledgerForm";
import { countLabel } from "@/screens/txns/tabs/ManageCard";
import type { CategoryForm } from "@/screens/txns/useCategoryForm";
import type { TxnType } from "@/types";
import { DeleteActions } from "./DeleteActions";
import { Panel, PanelPlaceholder } from "./Panel";
import styles from "./panels.module.css";

const KIND_LABEL: Record<TxnType, string> = { out: "지출", in: "수입" };

interface CategoryRuleListProps extends Pick<CategoryForm, "rows" | "pro" | "busy"> {
  state: ListState;
  headingRef?: Ref<HTMLHeadingElement>;
  onRemove: (id: string) => void;
  /** 목록 아래의 오류와 추가 버튼·폼 */
  children?: ReactNode;
}

export function CategoryRuleList({ rows, pro, busy, state, headingRef, onRemove, children }: CategoryRuleListProps) {
  return (
    <Panel title="자동 분류" headingRef={headingRef} count={countLabel(rows.length, pro ? null : FREE_CATEGORIES)}
      description="은행 내역을 가져올 때 상대방 이름이 일치하면 분류를 채워요. 상대방이 없는 일반 거래는 원래 거래명을 사용해요.">
      <PanelPlaceholder state={state} loading="자동 분류를 불러오고 있어요…" empty="아직 자동 분류 규칙이 없어요." />
      {rows.length > 0 && <ul aria-label="자동 분류 규칙" className={styles.list}>
        {rows.map(({ rule, stopped }) => (
          <li key={rule.id} className={styles.compact}>
            <div className={styles.line}>
              <span className={styles.lines}>
                <b>{rule.party}</b>
                <span className={styles.caption}>{KIND_LABEL[rule.kind]}{stopped && " · 무료 한도 초과로 중지됨"}</span>
              </span>
              <span className={styles.arrow}><Icon name="arrowRight" size={16} /></span>
              <Badge>{rule.category}</Badge>
              <DeleteActions name={`${rule.party} ${KIND_LABEL[rule.kind]} 규칙`} busy={busy} onRemove={() => onRemove(rule.id)} />
            </div>
          </li>
        ))}
      </ul>}
      {children}
    </Panel>
  );
}
