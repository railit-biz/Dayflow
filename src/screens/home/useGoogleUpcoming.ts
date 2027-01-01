import { useGoogleEvents } from "@/data/useGoogleCalendar";
import { toLocalYmd } from "@/lib/date";
import { WINDOW_DAYS } from "./upcomingItems";

/** "다가오는 일"에 더할 구글 일정. 읽지 못하면 비어 있다. 까닭은 캘린더에서 알린다. */
export function useGoogleUpcoming(today: Date) {
  const last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + WINDOW_DAYS - 1);
  return useGoogleEvents(toLocalYmd(today), toLocalYmd(last)).events;
}
