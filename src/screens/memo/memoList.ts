import { FOLDERS, type MemoFacets } from "@/data/memos";
import type { MemoDoc } from "@/types";

// PC 폴더 줄과 모바일 폴더 칩이 함께 쓰는 계산.

export interface MemoFolderItem {
  id: string;
  label: string;
  icon: string;
  count: number;
}

/** 폴더별 메모 수. 휴지통은 삭제가 바로 지워지는 지금 구조에서 늘 비어 있어 뺀다. */
export function memoFolderItems(facets: Pick<MemoFacets, "folderCount" | "starredCount" | "totalCount">): MemoFolderItem[] {
  return FOLDERS.filter(({ id }) => id !== "trash").map(({ id, label, icon }) => ({
    id,
    label,
    icon,
    count: id === "all" ? facets.totalCount : id === "starred" ? facets.starredCount : facets.folderCount[id] ?? 0,
  }));
}

export const memoTitle = (memo: Pick<MemoDoc, "title">): string => memo.title || "제목 없음";

/** 목록 머리의 개수. 검색 중에는 폴더 전체 수로 읽히지 않게 다르게 적는다. */
export function memoListSummary(folder: string, search: string, count: number): string {
  if (search.trim()) return `찾은 메모 ${count}개`;
  return `${FOLDERS.find(({ id }) => id === folder)?.label ?? "메모"} ${count}개`;
}
