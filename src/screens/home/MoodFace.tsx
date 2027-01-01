import type { Mood } from "@/data/daily-log";

const FACES: Record<Mood, string> = {
  calm: "M7 10.5c.6.7 1.9.7 2.5 0M14.5 10.5c.6.7 1.9.7 2.5 0M9 15c1.5 1 4.5 1 6 0",
  happy: "M8.5 9.5h.01M15.5 9.5h.01M7.5 13.5c1.5 4 7.5 4 9 0z",
  sleepy: "M7 10h3M14 10h3M10 16h4",
  fire: "M7 8.5l3 1M17 8.5l-3 1M9 11.5h.01M15 11.5h.01M9.5 16h5",
  tired: "M8.5 10h.01M15.5 10h.01M8 16c1-1.5 2-1.5 3 0s2 1.5 3 0 1.5-1 2-.5",
  sad: "M8.5 10h.01M15.5 10h.01M8.5 16.5c1.5-2 5.5-2 7 0",
};

/** 기분 얼굴. 이름은 옆의 글자가 읽어 주므로 그림은 숨긴다. */
export function MoodFace({ mood }: { mood: Mood }) {
  return (
    <svg viewBox="0 0 24 24" width={30} height={30} fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" />
      <path d={FACES[mood]} />
    </svg>
  );
}
