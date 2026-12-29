import { useRef, useState } from "react";
import { getDataSource } from "@/data/source";
import { useStickyNotes } from "@/data/sticky-notes";
import type { StickyColor, StickyNote } from "@/types";

export type StickyDraft = Partial<Pick<StickyNote, "title" | "text">>;

/** 홈 보드의 스티커 목록과 추가·수정·떼기. */
export function useDeskBoard() {
  const { data: notes, upsert, remove, quota } = useStickyNotes();
  const repository = getDataSource().stickyNotes;
  const [color, setColor] = useState<StickyColor>("yellow");
  const adding = useRef(false);
  const [creating, setCreating] = useState(false);
  const [addFailed, setAddFailed] = useState(false);

  const add = async () => {
    if (adding.current || repository.store.getSnapshot().length >= quota.limit) return;
    adding.current = true;
    setCreating(true);
    setAddFailed(false);
    try {
      await upsert({ color, title: "새 메모", text: "", date: new Date().toISOString(), author: "나" });
    } catch {
      setAddFailed(true);
    } finally {
      adding.current = false;
      setCreating(false);
    }
  };

  const patch = async (id: StickyNote["id"], change: StickyDraft) => {
    const latest = repository.store.getSnapshot().find((note) => note.id === id);
    if (!latest) throw new Error("Sticky note is no longer available");
    await upsert({ ...latest, ...change });
  };

  return { notes, quota, color, setColor, creating, addFailed, add, patch, remove };
}
