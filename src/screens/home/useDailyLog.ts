import { useState } from "react";
import type { DailyLog, Mood } from "@/data/daily-log";
import { getDataSource } from "@/data/source";
import { useRepositoryQuery } from "@/data/useRepositoryQuery";
import { useQueuedPatch } from "@/hooks/useQueuedPatch";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";

/** 오늘의 기분과 한 줄. 글은 칸을 벗어날 때 저장한다. */
export function useDailyLog() {
  const today = useToday();
  const date = toLocalYmd(today);
  const repository = getDataSource().dailyLog;
  const { data, upsert } = useRepositoryQuery(repository);
  const entry = data.find((log) => log.id === date);
  const [draft, setDraft] = useState<string>();
  const { save, failed, reason } = useQueuedPatch(async (patch: Partial<Pick<DailyLog, "mood" | "oneLine">>) => {
    const latest = repository.store.getSnapshot().find((log) => log.id === date);
    await upsert({ id: date, date, mood: "calm", oneLine: "", ...latest, ...patch });
    if (patch.oneLine !== undefined) {
      setDraft((current) => current === patch.oneLine ? undefined : current);
    }
  });
  return {
    today,
    mood: entry?.mood,
    line: draft ?? entry?.oneLine ?? "",
    failed,
    reason,
    onMood: (mood: Mood) => void save({ mood }),
    onLine: setDraft,
    onCommit: () => { if (draft !== undefined) void save({ oneLine: draft }); },
    onRetry: () => void save(draft === undefined ? undefined : { oneLine: draft }),
  };
}
