import { useEffect, useRef, useState } from "react";
import { memoShareUrl } from "@/lib/memo-share";
import { supabase } from "@/lib/supabase";
import { useDataModeStore } from "@/store/dataMode";
import type { MemoDoc } from "@/types";

export interface MemoShare {
  /** 데모에는 저장할 곳이 없어 공유할 수 없다. */
  available: boolean;
  /** undefined 면 아직 모른다. null 이면 공유하지 않는 메모다. */
  url: string | null | undefined;
  busy: boolean;
  error: string;
  copied: boolean;
  load: () => Promise<void>;
  toggle: (on: boolean) => Promise<void>;
  copy: () => Promise<void>;
}

/** 메모의 공유 상태. 공유 창을 열 때 load 로 읽는다. */
export function useMemoShare(id: MemoDoc["id"]): MemoShare {
  const live = useDataModeStore((state) => state.mode) === "live";
  const db = live ? supabase : null;
  const noteId = String(id);
  const [url, setUrl] = useState<string | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const run = async (work: (client: NonNullable<typeof db>) => Promise<string | null>, failure: string) => {
    if (!db || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const token = await work(db);
      setUrl(token && memoShareUrl(window.location.origin, token));
      setCopied(false);
    } catch {
      setError(failure);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const read = async (client: NonNullable<typeof db>) => {
    const { data, error } = await client.from("note_shares").select("token").eq("note_id", noteId);
    if (error) throw error;
    return data[0]?.token ?? null;
  };

  return {
    available: db !== null,
    url, busy, error, copied,
    load: () => run(read, "공유 상태를 확인하지 못했어요."),
    toggle: (on) => run(async (client) => {
      if (!on) {
        const { error } = await client.from("note_shares").delete().eq("note_id", noteId);
        if (error) throw error;
        return null;
      }
      const { error } = await client.from("note_shares").insert({ note_id: noteId });
      // 다른 기기에서 먼저 켰으면 그 주소를 그대로 쓴다.
      if (error && error.code !== "23505") throw error;
      return read(client);
    }, on ? "공유를 켜지 못했어요. 다시 시도해 주세요." : "공유를 끄지 못했어요. 링크가 아직 열릴 수 있어요."),
    copy: async () => {
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        window.prompt("아래 링크를 복사해 주세요", url);
        return;
      }
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    },
  };
}
