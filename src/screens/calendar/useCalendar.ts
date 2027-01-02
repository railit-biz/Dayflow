import { useMemo, useState } from "react";
import { useEvents } from "@/data/events";
import { useGoogleMonth } from "@/data/useGoogleCalendar";
import { toLocalYmd } from "@/lib/date";
import { calendarMonth, moveMonth } from "./calendarMonth";

export function useCalendar(today: Date) {
  const { data: events } = useEvents();
  const todayYmd = toLocalYmd(today);
  // 보이는 달은 고른 날이 든 달이다. 앞뒤 달 날짜를 고르면 그 달로 옮겨 간다.
  const [selected, setSelected] = useState(todayYmd);
  const google = useGoogleMonth(selected);
  const month = useMemo(() => calendarMonth([...events, ...google.events], selected, todayYmd), [events, google.events, selected, todayYmd]);
  const move = (offset: number) => setSelected((date) => moveMonth(date, offset, todayYmd));

  return {
    month,
    google,
    onSelect: setSelected,
    onPrevious: () => move(-1),
    onNext: () => move(1),
    onToday: () => setSelected(todayYmd),
  };
}
