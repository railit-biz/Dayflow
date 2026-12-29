import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui";
import type { Subscription } from "@/types";
import { SubsOverview } from "./SubsOverview";
import { SubsTable } from "./SubsTable";
import type { BillingDay, SubRow, SubSortKey, SubsPhase, SubsSummary } from "./subsModel";
import styles from "./SubsPage.module.css";

export interface SubsViewProps {
  phase: SubsPhase;
  rows: readonly SubRow[];
  summary: SubsSummary;
  next?: SubRow & { due: number };
  week: readonly BillingDay[];
  sortBy: SubSortKey;
  onSort: (key: SubSortKey) => void;
  onAdd: () => void;
  onEdit: (sub: Subscription) => void;
}

export function SubsView({ phase, rows, summary, next, week, sortBy, onSort, onAdd, onEdit }: SubsViewProps) {
  const { activeCount, pausedCount } = summary;
  return (
    <div className={styles.page} data-screen-label="06 정기구독">
      <PageHeader
        title="정기구독"
        subPlacement="inline"
        sub={rows.length === 0
          ? "매달·매년 나가는 결제를 한곳에 모아 봐요"
          : `사용 중 ${activeCount}건${pausedCount > 0 ? ` · 일시정지 ${pausedCount}건` : ""}`}
        actions={
          <Button variant="primary" onClick={onAdd}>
            <Icon name="plus" size={16} /> 구독 추가
          </Button>
        }
      />

      {phase === "error" && (
        <Card>
          <EmptyState
            role="alert"
            title="구독을 불러오지 못했어요"
            description="잠시 후 새로고침해 주세요."
          />
        </Card>
      )}
      {phase === "loading" && (
        <Card>
          <EmptyState compact role="status" title="불러오는 중이에요…" />
        </Card>
      )}
      {phase === "empty" && (
        <Card>
          <EmptyState
            title="아직 등록한 구독이 없어요"
            description="넷플릭스나 통신비처럼 정기적으로 나가는 결제를 적어 두면, 홈에서 다가오는 결제일을 미리 볼 수 있어요."
            action={
              <Button variant="primary" onClick={onAdd}>
                첫 구독 추가하기
              </Button>
            }
          />
        </Card>
      )}
      {phase === "ready" && (
        <>
          <SubsOverview summary={summary} next={next} week={week} />
          <SubsTable rows={rows} sortBy={sortBy} onSort={onSort} onEdit={onEdit} />
        </>
      )}
    </div>
  );
}
