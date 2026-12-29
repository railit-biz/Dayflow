import * as Sentry from "@sentry/nextjs";

const SAFE_CODE = /^\w{1,40}$/;
const NETWORK = /failed to fetch|fetch failed|networkerror|load failed/i;

function failureCode(reason: unknown): string {
  const { code, message } = (reason ?? {}) as { code?: unknown; message?: unknown };
  if (typeof code === "string" && SAFE_CODE.test(code)) return code;
  if (typeof message === "string" && NETWORK.test(message)) return "network";
  return reason instanceof Error && SAFE_CODE.test(reason.name) ? reason.name : "unknown";
}

/**
 * 대시보드 데이터 로드 실패를 Sentry 로 보낸다.
 * Supabase 오류의 message·details·hint 에는 저장한 값이 들어갈 수 있고 Error 객체도 아니다.
 * 원문은 버리고 실패한 단계와 오류 코드로 새 Error 를 만든다.
 */
export function reportDataLoadFailure(stage: string, reason: unknown): void {
  const code = failureCode(reason);
  const error = new Error(`대시보드 데이터를 불러오지 못했어요 (${stage}, ${code})`);
  error.name = "DashboardLoadError";
  if (reason instanceof Error && reason.stack) {
    // V8 스택의 첫머리에는 원문 메시지가 들어 있다.
    const at = reason.stack.indexOf(reason.message);
    const frames = at < 0 ? reason.stack : reason.stack.slice(at + reason.message.length);
    error.stack = `${error.name}: ${error.message}\n${frames}`;
  }
  Sentry.captureException(error, {
    tags: { "data_load.stage": stage, "data_load.code": code },
    fingerprint: ["dashboard-data-load", stage, code],
  });
}
