import { useLayoutEffect, useRef, useState } from "react";
import { createSaveQueue, type SaveStatus } from "@/lib/saveQueue";

/** 연속 편집을 같은 행에 순서대로 적용하고 실패한 변경을 다시 시도한다. */
export function useQueuedPatch<Patch extends object>(persist: (patch: Patch) => Promise<void>) {
  const latest = useRef(persist);
  useLayoutEffect(() => { latest.current = persist; }, [persist]);
  const [{ status, reason }, setState] = useState<{ status: SaveStatus; reason?: unknown }>({ status: "idle" });
  const [queue] = useState(() => createSaveQueue<Patch>((patch) => latest.current(patch),
    (status, reason) => setState({ status, reason })));
  return {
    save: (patch?: Patch) => patch ? queue.save(patch) : queue.flush(),
    saving: status === "saving",
    failed: status === "error",
    /** 저장하지 못한 이유. SaveError 에 넘긴다. */
    reason,
    isWriting: queue.isWriting,
  };
}
