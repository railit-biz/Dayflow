import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createMemoDraft, useMemoFacets, useMemos } from "@/data/memos";
import { getDataSource } from "@/data/source";
import { saveFailure } from "@/data/source/save-error";
import { DELETE_FAILED, SAVE_FAILED } from "@/hooks/useFormAction";
import type { MemoDoc } from "@/types";
import { filterMemos, type MemoSort } from "./memoSearch";
import { memoTitle } from "./memoList";

/** PC 메모 화면의 선택(주소 ?id=), 걸러 보기, 저장·삭제. 화면을 바꾸는 일은 모두 편집기의 저장을 먼저 기다린다. */
export function useMemoPage() {
  const [folder, setFolder] = useState("all");
  const searchParams = useSearchParams();
  const linkedId = searchParams.get("id");
  const [activeId, setActiveId] = useState(linkedId);
  const [pendingId, setPendingId] = useState<MemoDoc["id"] | null>(null);
  const selectMemo = (id: string | null) => {
    setActiveId(id);
    const url = new URL(window.location.href);
    if (id === null) url.searchParams.delete("id");
    else url.searchParams.set("id", id);
    window.history.replaceState(null, "", url);
  };
  const flushEditor = useRef<(() => Promise<boolean>) | null>(null);
  useEffect(() => {
    if (linkedId === activeId || linkedId !== new URL(window.location.href).searchParams.get("id")) return;
    let current = true;
    async function selectLink() {
      if (await (flushEditor.current?.() ?? true) && current) setActiveId(linkedId);
    }
    void selectLink();
    return () => { current = false; };
  }, [linkedId, activeId]);
  const { all: memos, upsert, remove } = useMemos();
  const facets = useMemoFacets();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<MemoSort>("updated");
  const [quickOpen, setQuickOpen] = useState(false);
  const actionPending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deletedRow, setDeletedRow] = useState<{ index: number } | null>(null);

  const run = async (work: () => Promise<unknown>, failure: string) => {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setError("");
    try {
      if (await (flushEditor.current?.() ?? true)) await work();
    } catch (reason) {
      setError(saveFailure(reason, failure));
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  };

  // Cmd/Ctrl+K — 메모 빠른 검색 토글.
  // dashboard/layout 도 같은 단축키로 전역 SearchOverlay 를 띄우기 때문에
  // capture phase + stopImmediatePropagation 으로 메모 화면에서는 메모 검색만 열리게 한다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (e.defaultPrevented || e.isComposing || e.repeat) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setQuickOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, []);

  const openMemoFromQuick = async (id: MemoDoc["id"]) => {
    if (!(await (flushEditor.current?.() ?? true))) {
      setQuickOpen(false);
      return;
    }
    selectMemo(String(id));
    setFolder("all"); // 다른 폴더에 있던 메모도 목록에 보이도록
    setSearch("");
    setQuickOpen(false);
  };

  const filtered = useMemo(() => filterMemos(memos, folder, search, sort), [memos, folder, search, sort]);

  // 자동 선택한 첫 행도 저장에 실패하면 검색·정렬 중 재시도할 수 있어야 한다.
  const active = activeId == null
    ? (pendingId == null ? undefined : memos.find((m) => m.id === pendingId)) ?? filtered[0]
    : memos.find((m) => String(m.id) === activeId);

  const selectFromList = async (id: MemoDoc["id"]) => {
    if (await (flushEditor.current?.() ?? true)) selectMemo(String(id));
  };

  const toggleStar = (m: MemoDoc) => void run(
    async () => {
      const latest = getDataSource().memos.store.getSnapshot().find(({ id }) => id === m.id);
      if (latest) await upsert({ ...latest, starred: !latest.starred });
    },
    SAVE_FAILED,
  );

  const removeMemo = (m: MemoDoc) => {
    if (!window.confirm(`"${memoTitle(m)}" 메모를 삭제할까요?`)) return;
    void run(async () => {
      await remove(m.id);
      onDeleted(m.id);
    }, DELETE_FAILED);
  };

  const selectFolder = async (id: string) => {
    if (!(await (flushEditor.current?.() ?? true))) return;
    setFolder(id);
    selectMemo(null);
  };

  const newMemo = () => void run(async () => {
    const saved = await upsert(createMemoDraft(folder));
    setSearch("");
    if (folder === "starred") setFolder("all");
    selectMemo(String(saved.id));
  }, SAVE_FAILED);

  // 삭제를 누른 시점의 filtered 를 쓰므로 지운 메모가 있던 줄을 알 수 있다.
  function onDeleted(id: MemoDoc["id"]) {
    setDeletedRow({ index: Math.max(0, filtered.findIndex((m) => m.id === id)) });
    if (activeId === String(id)) selectMemo(null);
  }

  return {
    memos,
    facets,
    filtered,
    active,
    /** 주소가 가리키는 메모가 없다. */
    missing: activeId != null && !active,
    folder,
    selectFolder,
    search,
    setSearch,
    sort,
    setSort,
    busy,
    error,
    deletedRow,
    selectFromList,
    toggleStar,
    removeMemo,
    newMemo,
    onDeleted,
    setPendingId,
    flushEditor,
    quickOpen,
    setQuickOpen,
    openMemoFromQuick,
  };
}
