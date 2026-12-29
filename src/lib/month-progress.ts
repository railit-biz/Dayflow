/** 이번 달이 얼마나 지났는지(%). 오늘까지 지난 것으로 본다. */
export function monthProgress(today: Date): number {
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return Math.round((today.getDate() / days) * 100);
}
