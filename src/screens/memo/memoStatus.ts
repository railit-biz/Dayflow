import type { SaveStatus } from "@/lib/saveQueue";

/** 저장 상태 한마디. pending 은 아직 보내지 않은 입력까지 포함한다. */
export function saveStatusText(status: SaveStatus, pending: boolean): string {
  if (status === "error") return "저장 실패";
  if (pending) return "저장 중…";
  return status === "saved" ? "저장했어요" : "자동 저장";
}

export interface MemoStats {
  chars: number;
  words: number;
  minutes: number;
}

/** 1분에 400자를 읽는다고 본다. 빈 메모도 1분으로 적는다. */
export const memoStats = (chars: number, words: number): MemoStats =>
  ({ chars, words, minutes: Math.max(1, Math.round(chars / 400)) });

/** 제목은 한 줄이다. 붙여 넣은 줄바꿈은 띄어쓰기로 바꾸고 끝의 줄바꿈은 버린다. */
export const singleLine = (value: string): string =>
  value.replace(/\s*[\r\n]+\s*$/, "").replace(/\s*[\r\n]+\s*/g, " ");
