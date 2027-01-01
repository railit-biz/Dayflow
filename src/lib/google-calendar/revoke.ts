/** 탈퇴하기 전에 구글 권한을 취소한다. 실패해도 탈퇴를 막지 않는다. */
export async function revokeGoogleCalendar(): Promise<void> {
  await fetch("/api/google-calendar", { method: "DELETE", signal: AbortSignal.timeout(12_000) }).catch(() => undefined);
}
