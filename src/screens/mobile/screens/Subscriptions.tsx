import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import { useSubscriptions } from "@/data/subscriptions";
import { useToday } from "@/hooks/useToday";
import { MobileListState } from "@/screens/mobile/shared/MobileScreenState";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import type { Subscription } from "@/types";
import { SubsAll, SubsTotal, SubsUpcoming } from "./subscriptions/SubsSections";
import { ALL, subsView } from "./subscriptions/subsView";
import styles from "./Subscriptions.module.css";

export interface SubscriptionsScreenProps {
  onBack: () => void;
  onAdd: () => void;
  /** 구독을 누르면 수정 시트 (상태 변경·삭제 포함) */
  onEdit: (sub: Subscription) => void;
}

/** 모바일 구독 관리 — 합계 → 다가오는 결제 → 전체 목록. */
export const SubscriptionsScreen = ({ onBack, onAdd, onEdit }: SubscriptionsScreenProps) => {
  const { all, status } = useSubscriptions();
  const today = useToday();
  const [filter, setFilter] = useState(ALL);
  const view = useMemo(() => subsView(all, filter, today), [all, filter, today]);
  const addLabel = <><Icon name="plus" size={16} />구독 추가</>;

  return (
    <div>
      <SubHeader
        title="구독 관리"
        onBack={onBack}
        action={<Button className={styles.add} onClick={onAdd}>{addLabel}</Button>}
      />
      {status === "error" || all.length === 0 ? (
        <MobileListState
          status={status}
          loading="구독을 불러오는 중이에요…"
          error="구독을 불러오지 못했어요"
          empty={{
            title: "아직 구독이 없어요",
            description: "매달 빠져나가는 구독을 추가해 한눈에 관리해 보세요.",
            action: <Button variant="primary" onClick={onAdd}>{addLabel}</Button>,
          }}
        />
      ) : (
        <div className={styles.wrap}>
          <SubsTotal {...view} />
          <SubsUpcoming upcoming={view.upcoming} onEdit={onEdit} />
          <SubsAll {...view} onFilter={setFilter} onEdit={onEdit} />
        </div>
      )}
    </div>
  );
};
