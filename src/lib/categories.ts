// ============================================================
// Category & color maps
// ============================================================

/**
 * 거래/가계부 카테고리 → 색상.
 */
export const TRANSACTION_CATEGORIES = {
  이체: "#727ba8",
  카페: "#a4704e",
  유류비: "#23877f",
  식비: "#e89aac",
  외식: "#e25c4d",
  주거: "#1f1d18",
  교통: "#8ec0d6",
  쇼핑: "#e8c84a",
  여가: "#a8d09b",
  구독: "#a259ff",
  건강: "#4a8d5a",
  도서: "#2c5e8b",
  급여: "#4a8d5a",
  부수입: "#4a8d5a",
  환불: "#4a8d5a",
  기타: "#c9bd9f",
};

/** Event modal categories (업무/개인/운동/금융/기타). */
export const EVENT_CATEGORIES = ["업무", "개인", "운동", "금융", "기타"];

/** Color palette used in event create/edit modals. */
export const EVENT_COLOR_PALETTE = [
  "var(--red)",
  "#e89aac",
  "#8ec0d6",
  "#4a8d5a",
  "#e8c84a",
  "#d4c1f0",
  "var(--ink)",
];

/** 일정 분류 → 색 토큰. 값은 styles.css 의 --cat-* (라이트·다크). */
export const EVENT_CATEGORY_COLORS: ReadonlyArray<readonly [string, string]> = [
  ["업무", "var(--cat-work)"],
  ["개인", "var(--cat-me)"],
  ["운동", "var(--cat-body)"],
  ["금융", "var(--cat-money)"],
  ["기타", "var(--cat-etc)"],
];

const eventColors = new Map(EVENT_CATEGORY_COLORS);

/**
 * 화면에 그릴 일정 색. 아는 분류면 토큰, 아니면 저장된 색, 둘 다 없으면 기타 색.
 * 예전 행에는 옛 색 문자열이 남아 있어 화면에서 event.color 를 직접 읽지 않는다.
 */
export function eventColor(event: { cat?: string; color?: string }): string {
  return eventColors.get(event.cat ?? "") ?? (event.color || "var(--cat-etc)");
}

/** 정기구독 카테고리 ({ id, label, color }). */
export const SUBS_CATEGORIES = [
  { id: "all", label: "전체", color: "var(--ink)" },
  { id: "업무 도구", label: "업무 도구", color: "#a259ff" },
  { id: "엔터테인먼트", label: "엔터테인먼트", color: "#e25c4d" },
  { id: "음악", label: "음악", color: "#4a8d5a" },
  { id: "클라우드", label: "클라우드", color: "#3a8dde" },
  { id: "쇼핑", label: "쇼핑", color: "#e8c84a" },
  { id: "독서", label: "독서", color: "#2c5e8b" },
  { id: "건강", label: "건강", color: "#a8d09b" },
  { id: "기타", label: "기타", color: "#c9bd9f" },
];
