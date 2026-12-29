import { useCallback, useSyncExternalStore } from "react";

/**
 * CSS 미디어 쿼리 일치 여부.
 *
 * 서버와 hydration 첫 렌더에서는 항상 false 를 돌려주고, hydration 이 끝난 뒤
 * 실제 값으로 다시 그린다. 첫 렌더에서 window 를 읽으면 서버 HTML(false)과
 * 달라져 좁은 화면에서 hydration 오류가 난다.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", notify);
      return () => mql.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * 모바일 화면을 쓰는 조건. 좁은 창이거나, 가로로 돌린 터치 폰(짧은 변 500px 이하)이다.
 *
 * 폰은 창 높이가 아니라 기기 크기로 가린다. 안드로이드는 키보드가 뜨면 창 높이가 줄어
 * (viewport 의 resizes-content), 창 높이로 가리면 가로로 든 태블릿이 입력 중에 모바일로 바뀐다.
 * iOS 는 돌려도 기기 폭·높이가 세로 기준이라 두 값을 모두 본다.
 *
 * app/(auth)/AuthSkeleton.module.css 의 @media 도 같은 조건을 쓴다.
 */
export const MOBILE_QUERY = [
  "(max-width: 768px)",
  "(orientation: landscape) and (pointer: coarse) and (max-device-width: 500px)",
  "(orientation: landscape) and (pointer: coarse) and (max-device-height: 500px)",
].join(", ");

/** PC·모바일 화면 선택. 대시보드와 인증 화면이 같은 기준을 쓴다. */
export function useIsMobileScreen(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}
