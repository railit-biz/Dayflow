export const IMAGE_URL_ONLY = "http:// 또는 https://로 시작하는 이미지 주소만 넣을 수 있어요.";

/** 메모에 넣을 수 있는 이미지 주소. data: 같은 주소는 저장해도 다시 열 때 편집기가 버리므로 받지 않는다. */
export function memoImageUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
