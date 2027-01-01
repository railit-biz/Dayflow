import { Notice, TextLink } from "@/components/ui";
import type { GoogleProblem } from "@/data/useGoogleCalendar";
import { GOOGLE_RETURN_PATH } from "@/lib/google-calendar/types";

/** 구글 일정을 못 읽었을 때 캘린더 위에 보여 주는 안내. 내 일정은 그대로 나온다. */
export function GoogleCalendarNotice({ problem, onRetry, className }: {
  problem: GoogleProblem; onRetry: () => void; className?: string;
}) {
  if (!problem) return null;
  return problem === "reconnect" ? (
    <Notice role="status" className={className} action={<TextLink href={GOOGLE_RETURN_PATH}>다시 연결하기</TextLink>}>
      구글 캘린더 연결이 끊겨서 구글 일정이 보이지 않아요.
    </Notice>
  ) : (
    <Notice role="status" className={className} action={<TextLink onClick={onRetry}>다시 시도</TextLink>}>
      구글 일정을 불러오지 못했어요.
    </Notice>
  );
}
