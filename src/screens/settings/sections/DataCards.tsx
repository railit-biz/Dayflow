import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";
import type { DataExport } from "./useDataExport";
import styles from "./sections.module.css";

export const ExportCard = ({ csvReady, jsonReady, exporting, error, exportCsv, exportJson }: DataExport) => (
  <SettingsCard heading="백업 · 내보내기">
    <SettingRow label="거래 내역 내보내기" sub="CSV 형식 · 전체 기간">
      <Button onClick={exportCsv} disabled={!csvReady} aria-label="거래 내역 다운로드">
        <Icon name="download" size={16} />다운로드
      </Button>
    </SettingRow>
    <SettingRow
      label="주요 기록 내보내기"
      sub="JSON 형식 · 거래, 일정, 메모, 스티커, 할 일, 구독, 고정 정보, 오늘의 한 줄, 예산·반복 거래, 자동 분류, 저축 목표"
    >
      <Button onClick={exportJson} disabled={!jsonReady || exporting}
        aria-label={exporting ? "주요 기록 준비 중…" : "주요 기록 다운로드"}>
        <Icon name="download" size={16} />{exporting ? "준비 중…" : "다운로드"}
      </Button>
    </SettingRow>
    {error && <p className={cx(styles.status, styles.error, styles.cardError)} role="alert">{error}</p>}
  </SettingsCard>
);

export const DangerCard = ({ authed, onDelete }: { authed: boolean; onDelete: () => void }) => (
  <SettingsCard heading="위험 구역">
    <SettingRow label="계정 삭제" sub="모든 데이터가 영구 삭제돼요">
      <Button variant="danger" onClick={onDelete} disabled={!authed}
        title={authed ? undefined : "로그인 후 이용할 수 있어요."}>
        계정 삭제
      </Button>
    </SettingRow>
  </SettingsCard>
);
