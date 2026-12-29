type ViewportTop = Pick<VisualViewport, "pageTop">;

/**
 * 눈에 보이는 화면의 위 끝. getBoundingClientRect 와 같은 기준이다.
 *
 * visualViewport.offsetTop 을 쓰지 않는다. iOS Safari 는 키보드를 띄우며 문서를 밀어 올리면
 * 그 거리를 scrollY 와 offsetTop 양쪽에 적는데, getBoundingClientRect 는 이미 밀린 뒤의 값이라 두 번 빼게 된다.
 * 표준에서는 pageTop = scrollY + offsetTop 이라 다른 브라우저에서는 offsetTop 과 같다.
 */
export const visibleTop = (viewport: ViewportTop, scrollY: number): number =>
  Math.max(0, viewport.pageTop - scrollY);
