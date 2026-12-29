// 오늘 끝낸 집중 횟수. 이 기기의 localStorage 에만 두고 계정별로 나눈다.
type LogStorage = Pick<Storage, "getItem" | "setItem">;

const keyOf = (userId: string | null) => `dayflow.pomodoro.${userId ?? "guest"}`;

const browserStorage = (): LogStorage => window.localStorage;

/** ymd 에 끝낸 횟수. 다른 날의 기록이거나 읽을 수 없으면 0 */
export function readSessions(userId: string | null, ymd: string, storage = browserStorage): number {
  try {
    const saved: unknown = JSON.parse(storage().getItem(keyOf(userId)) ?? "null");
    if (typeof saved !== "object" || saved === null) return 0;
    const { date, count } = saved as { date?: unknown; count?: unknown };
    return date === ymd && Number.isSafeInteger(count) && Number(count) > 0 ? Number(count) : 0;
  } catch {
    return 0;
  }
}

/** 한 번 더하고 새 횟수를 돌려준다. 저장할 수 없는 환경이면 null */
export function addSession(userId: string | null, ymd: string, storage = browserStorage): number | null {
  const count = readSessions(userId, ymd, storage) + 1;
  try {
    storage().setItem(keyOf(userId), JSON.stringify({ date: ymd, count }));
    return count;
  } catch {
    return null;
  }
}
