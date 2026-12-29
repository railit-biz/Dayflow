/** 실제 서버도 돌려줄 수 있는 오류. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

/** 가짜 서버가 흉내 내지 않는 요청. 테스트를 실패시켜 드러낸다. */
export class Unsupported extends Error {}
