// 서버와 브라우저가 함께 쓰는 구글 일정의 모양.

export interface GoogleEvent {
  id: string;
  title: string;
  /** 종일이면 "YYYY-MM-DD", 아니면 시간대가 붙은 시각 */
  start: string;
  /** 끝. 종일이면 마지막 날의 다음 날이다. */
  end: string;
  allDay: boolean;
  place?: string;
  /** 구글 캘린더에서 이 일정을 여는 주소 */
  url: string;
}

/** off: 연결하지 않음 · on: 연결됨 · reconnect: 구글이 권한을 거절해 다시 연결해야 함 */
export type GoogleConnection = "off" | "on" | "reconnect";

export interface GoogleEventsReply {
  connection: GoogleConnection;
  events: GoogleEvent[];
}

/** 한 번에 읽을 수 있는 가장 긴 기간(일). 한 달과 서머타임 여유. */
export const MAX_RANGE_DAYS = 32;

/** 연결하고 돌아오는 화면. PC 는 설정의 연동, 모바일은 프로필이 열린다. */
export const GOOGLE_RETURN_PATH = "/dashboard/settings?tab=connections";

export type GoogleReturn = "connected" | "denied" | "scope" | "failed";
