interface Viewport {
  /** 보이는 화면의 위 끝(lib/visible-area.ts) */
  top: number;
  height: number;
  scale: number;
}

/**
 * 키보드가 뜬 동안 화면 위아래에서 비워 둘 높이.
 * covered 는 가려진 전체 높이라 화면이 밀리기만 할 때는 바뀌지 않는다.
 */
export function keyboardInsets(bounds: { top: number; bottom: number }, viewport: Viewport) {
  const covered = Math.round(bounds.bottom - bounds.top - viewport.height);
  // 손가락으로 확대한 상태나 주소창 높이만큼의 차이는 키보드가 아니다.
  if (Math.abs(viewport.scale - 1) >= 0.01 || covered <= 40) return { top: 0, bottom: 0, covered: 0 };
  const top = Math.min(covered, Math.max(0, Math.round(viewport.top - bounds.top)));
  return { top, bottom: covered - top, covered };
}

const CARET_GAP = 16;

/**
 * 커서가 바닥에 붙은 서식 줄 위로 보이려면 더 내려야 하는 거리. 이미 보이면 0.
 * 서식 줄은 스크롤 영역 안쪽 바닥을 덮으므로 그 높이만큼 보이는 자리가 줄어든다.
 */
export function hiddenCaretScroll(caretBottom: number, scrollerBottom: number, footHeight: number): number {
  return Math.max(0, caretBottom + CARET_GAP - (scrollerBottom - footHeight));
}
