// ============================================================
// 저장 오류 → 이용자에게 보여 줄 수 있는 이유
// ============================================================
//
// DB 의 크기 제한(0024)에 걸리면 다시 눌러도 저장되지 않는다. 연결 문제와 구분해
// 어느 칸을 줄여야 하는지 알려 준다. 다른 오류는 그대로 둔다.

/** message 를 화면에 그대로 보여도 되는 저장 오류. */
export class SaveLimitError extends Error {
  override name = "SaveLimitError";
}

// 제약 이름 "<표>_<열>_size" → 화면에서 부르는 칸 이름.
const FIELD_LABELS: Record<string, string> = {
  notes_title: "메모 제목",
  notes_body: "메모 본문",
  notes_tags: "메모 태그",
  sticky_notes_title: "스티커 제목",
  sticky_notes_body: "스티커 내용",
  checklist_items_content: "할 일",
  daily_logs_one_line: "오늘의 한 줄",
  pinned_info_label: "고정 정보 이름",
  pinned_info_value: "고정 정보 내용",
  categories_name: "분류 이름",
  transactions_description: "거래명",
  transactions_counterparty: "상대방",
  transactions_memo: "거래 메모",
  subscriptions_name: "구독 이름",
  calendar_events_title: "일정 제목",
  calendar_events_place: "일정 장소",
  calendar_events_description: "일정 메모",
};

/** PostgREST 오류를 throw 할 오류로 바꾼다. */
export function toSaveError(error: { code?: string; message: string }): unknown {
  if (error.code !== "23514") return error;
  const field = /"(\w+)_size"/.exec(error.message)?.[1];
  if (!field) return error;
  const label = FIELD_LABELS[field];
  return new SaveLimitError(
    `글이 너무 길어 저장하지 못했어요. ${label ? `${label}의 글자 수를 줄여 주세요.` : "글자 수를 줄여 주세요."}`,
    { cause: error },
  );
}

/** 화면에 보여 줄 저장 실패 문구. 크기 제한이면 그 이유를, 다른 오류는 화면의 기본 문구를 쓴다. */
export function saveFailure(reason: unknown, fallback: string): string {
  return reason instanceof SaveLimitError ? reason.message : fallback;
}
