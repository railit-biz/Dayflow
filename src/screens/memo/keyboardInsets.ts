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
