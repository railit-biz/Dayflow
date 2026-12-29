/** 고정 월급일 입력값. 1~31 사이의 날짜가 아니면 null. */
export function parsePaydayInput(input: string): number | null {
  const value = input.trim();
  const day = Number(value);
  return /^\d{1,2}$/.test(value) && day >= 1 && day <= 31 ? day : null;
}
