import { ConfirmActions } from "@/components/ConfirmActions";
import { Button } from "@/components/ui";
import type { GoogleCalendarControl, GoogleCalendarState } from "@/data/useGoogleCalendar";
import { ComingSoonCard } from "../ComingSoonCard";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";
import styles from "./GoogleCalendarCard.module.css";

const READ_ONLY = "구글 일정을 캘린더와 홈에서 함께 봐요. 읽기만 하고, 일정을 Dayflow에 저장하지 않아요.";
const SUB: Record<Exclude<GoogleCalendarState, "closed">, string> = {
  demo: "데모에서는 연결할 수 없어요. 로그인하면 쓸 수 있어요.",
  loading: "연결 상태를 확인하고 있어요…",
  error: "연결 상태를 확인하지 못했어요.",
  off: READ_ONLY,
  on: "연결됐어요. 구글 캘린더에서 표시를 켠 캘린더의 일정이 보여요.",
  reconnect: "구글이 연결을 해제했어요. 다시 연결하면 일정이 보여요.",
};

/** 구글 캘린더 연결. 설정(PC)과 프로필(모바일)이 함께 쓴다. */
export function GoogleCalendarCard({ state, busy, error, retry, connect, disconnect }: GoogleCalendarControl) {
  if (state === "closed") {
    return <ComingSoonCard groups={[{ items: [{ label: "구글 캘린더", sub: "구글 일정을 캘린더와 홈에서 함께 보기" }] }]} />;
  }
  const disconnectButton = (
    <ConfirmActions
      name="구글 캘린더" label="연결 끊기" busy={busy} note="구글 일정이 더 보이지 않아요."
      confirm={<Button size="sm" variant="danger" disabled={busy} onClick={() => void disconnect()}>{busy ? "끊는 중…" : "끊기"}</Button>}
    >
      {state === "reconnect" && <Button size="sm" variant="primary" disabled={busy} onClick={() => void connect()}>다시 연결</Button>}
    </ConfirmActions>
  );
  return (
    <SettingsCard heading="연동">
      <SettingRow label="구글 캘린더" sub={SUB[state]}>
        {state === "error" && <Button size="sm" onClick={retry}>다시 확인</Button>}
        {state === "off" && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => void connect()}>{busy ? "여는 중…" : "연결하기"}</Button>
        )}
        {(state === "on" || state === "reconnect") && disconnectButton}
      </SettingRow>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </SettingsCard>
  );
}
