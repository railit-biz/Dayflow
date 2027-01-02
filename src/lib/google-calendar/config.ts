// 구글 캘린더 연동의 환경 변수. 세 값이 모두 있어야 연다.

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** 갱신 토큰을 암호화하는 32바이트 키 */
  key: Buffer;
}

type Env = Readonly<Record<string, string | undefined>>;

export function googleConfigFromEnv(env: Env = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const key = env.GOOGLE_CALENDAR_TOKEN_KEY;
  if (!clientId || !clientSecret || !key) return null;
  if (!/^[0-9a-f]{64}$/i.test(key)) {
    console.error("[google] GOOGLE_CALENDAR_TOKEN_KEY 는 openssl rand -hex 32 로 만든 64자여야 해요");
    return null;
  }
  return { clientId, clientSecret, key: Buffer.from(key, "hex") };
}
