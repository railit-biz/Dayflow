// 메모 공유 주소. 주소의 값은 DB(0025 note_shares)가 만든다.
export const SHARE_PATH = "/m";

const TOKEN = /^[0-9a-f]{32}$/;

/** 주소의 값이 DB 가 만드는 모양인지. 아니면 DB 에 묻지 않는다. */
export const isShareToken = (token: string) => TOKEN.test(token);

export const memoShareUrl = (origin: string, token: string) => new URL(`${SHARE_PATH}/${token}`, origin).href;

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** 서버에서 그리므로 기기 시간대 대신 한국 시간으로 적는다. */
export const sharedMemoDate = (iso: string) => dateFormat.format(new Date(iso));
