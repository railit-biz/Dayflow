import { DOW } from "@/lib/date";
import { EVENT_CATEGORIES, EVENT_CATEGORY_COLORS } from "@/lib/categories";

// ─────────────────────────────────────────────
// 캘린더 "빠른 일정(자연어)" 파서 — PC EventModal 과 모바일 AddEventSheet 공유.
// 순수 함수라 어느 화면에서도 재사용 가능. UI 는 각 화면이 담당.
// ─────────────────────────────────────────────

/** 카테고리 → 캘린더 범례 색상 (빠른 입력은 색을 안 고르므로 자동 매핑) */
export const CAT_COLOR: Record<string, string> = Object.fromEntries(
  EVENT_CATEGORY_COLORS as [string, string][],
);

export type ParsedEvent = {
  error?: string;
  date: Date;
  hour: number;
  min: number;
  cat: string;
  title: string;
  allDay: boolean;
  repeat: "none" | "매일" | "매주" | "매월";
};

// 때를 나타내는 말. 제목에 섞여 있어도 오전·오후를 정하는 근거로 쓴다.
const NIGHT = /(?<![가-힣])(?:오늘|한)?밤에?(?![가-힣])/;
const DINNER = /저녁(?!\s*메뉴)/; // "저녁 메뉴 회의" 는 저녁에 한다는 뜻이 아니다.
const EVENING = /회식|퇴근/;
// 이른 새벽 시각도 오전으로 볼 만큼 뚜렷한 말. "기상청"·"아침고요수목원" 같은 이름은 뺀다.
const WAKING = /아침(?!고요)|기상(?!\s*(?:청|캐스터|예보|특보|이변))/;

type ClockHint = {
  /** 입력 어디든 적힌 "오전"·"오후" */
  meridiem?: string;
  /** 시각 바로 앞에 붙은 말 (예: "저녁 7시"의 저녁) */
  before?: string;
  /** 시각과 날짜를 뺀 나머지 글 */
  text: string;
};

/**
 * 1~12시로 적은 시각을 24시간으로 바꾼다.
 * 오전·오후 → 시각 바로 앞의 말 → 제목에 있는 말 순서로 따르고,
 * 근거가 없으면 1~6시는 오후, 7~12시는 적은 그대로 읽는다.
 * 밤·저녁의 12시와 밤 1~3시는 그날 밤이 지난 다음 날이다.
 */
function to24Hour(hour: number, { meridiem, before, text }: ClockHint): { hour: number; nextDay?: boolean } {
  if (meridiem === "오전") return { hour: hour % 12 };
  if (meridiem === "오후") return { hour: (hour % 12) + 12 };

  const hint = before ?? text;
  if (/새벽/.test(hint)) return { hour: hour % 12 };
  const night = NIGHT.test(hint);
  const dinner = DINNER.test(hint);
  const late = night || dinner || EVENING.test(hint);
  const waking = WAKING.test(hint);
  const morning = waking || /출근/.test(hint);
  if (late && !morning) {
    if ((hour === 12 && (night || dinner)) || (hour <= 3 && night)) return { hour: hour % 12, nextDay: true };
    if (hour >= 4 && hour < 12) return { hour: hour + 12 };
  }
  // "3시 출근" 은 오후 근무일 수 있어 1~4시는 기본값을 따른다.
  if (morning && !late && (waking || hour >= 5)) return { hour };
  return { hour: hour <= 6 ? hour + 12 : hour };
}

// 파싱한 토큰은 rest 에서 지워가며 남는 텍스트를 제목으로 쓴다.
export function parseEvent(input: string, today = new Date()): ParsedEvent {
  let rest = input;

  const cat =
    EVENT_CATEGORIES.find((c) => rest.includes(c)) ||
    (/(미팅|회의|스탠드업|리뷰)/.test(rest)
      ? "업무"
      : /(운동|헬스|러닝|요가)/.test(rest)
        ? "운동"
        : "개인");
  rest = rest.replace(cat, "");

  // 반복: "매일/매주/매월"
  let repeat: "none" | "매일" | "매주" | "매월" = "none";
  const rep = rest.match(/매(일|주|월)/);
  if (rep) {
    repeat = `매${rep[1]}` as typeof repeat;
    rest = rest.replace(rep[0], "");
  }

  // 날짜: 내일/모레 → "5/15" 형식 → "다음 주 금요일" → "금요일"
  let error: string | undefined;
  const date = new Date(today);
  const md = rest.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
  if (/내일/.test(rest)) date.setDate(date.getDate() + 1);
  else if (/모레/.test(rest)) date.setDate(date.getDate() + 2);
  else if (md) {
    const month = Number(md[1]) - 1;
    const day = Number(md[2]);
    const passed = month < today.getMonth() || (month === today.getMonth() && day < today.getDate());
    date.setFullYear(today.getFullYear() + (passed ? 1 : 0), month, day);
    if (date.getMonth() !== month || date.getDate() !== day) {
      error = "달력에 있는 날짜를 적어 주세요.";
    }
    rest = rest.replace(md[0], "");
  } else {
    const week = rest.match(/(이번|다음|다다음)\s*주\s*([일월화수목금토])요(?:일)?/);
    // "요" 필수 — 없으면 "월급/입금"의 월·금이 요일로 오인된다.
    const m = rest.match(/([일월화수목금토])요(?:일)?/);
    if (week) {
      // 한 주는 월요일에 시작한다. "이번 주 일요일" 은 다가오는 일요일이다.
      const fromMonday = (day: number) => (day + 6) % 7;
      const target = DOW.indexOf(week[2] as (typeof DOW)[number]);
      const weeks = ["이번", "다음", "다다음"].indexOf(week[1]);
      date.setDate(date.getDate() + fromMonday(target) - fromMonday(date.getDay()) + weeks * 7);
      rest = rest.replace(week[0], "");
    } else if (m) {
      const target = DOW.indexOf(m[1] as (typeof DOW)[number]);
      let diff = target - date.getDay();
      if (diff <= 0) diff += 7;
      date.setDate(date.getDate() + diff);
      rest = rest.replace(m[0], "");
    }
  }
  rest = rest.replace(/(오늘|내일|모레)/, "");

  // 종일 여부 (시간보다 먼저 소비)
  const allDay = /종일/.test(rest);
  rest = rest.replace(/종일/, "");

  // 시간 (종일이면 무시) — 날짜 토큰 제거 후 매칭해야 "5/15"의 5를 시간으로 안 읽음
  let hour = 14,
    min = 0;
  if (!allDay) {
    // "3시" / "10:30" / "오전 11시 30분" / "저녁 7시 반" — 맨숫자("3명" 등) 오인 방지로 시·분 표기는 필수.
    // "3시간" 은 걸리는 시간이라 시각으로 읽지 않는다.
    const tm = rest.match(
      /(오전|오후)?\s*(?:(?<![가-힣])(새벽|아침|점심|낮|저녁|밤)에?\s*)?(\d{1,2})(?::(\d{2})\s*시?|\s*시(?!간))\s*(?:(\d{1,2})\s*분|(반)(?![가-힣]))?/,
    );
    if (tm) {
      const [token, meridiem, before, hourText, colonMin, minText, half] = tm;
      hour = parseInt(hourText, 10);
      min = half ? 30 : parseInt(colonMin ?? minText ?? "0", 10);
      if (hour > 23 || min > 59 || (meridiem && (hour < 1 || hour > 12))) {
        error = "시간을 확인해 주세요. 예) 오후 3시, 15:30";
      }
      // 끼니 이름은 제목이기도 하므로("저녁 7시 약속") 남기고, 때만 뜻하는 말은 시각과 함께 지운다.
      const meal = /아침|점심|저녁/.test(before ?? "") ? before : "";
      rest = rest.replace(token, ` ${meal} `);
      // "03:00" 처럼 0 을 붙이거나 13시 이상이면 24시간 표기라 그대로 둔다.
      if (hour >= 1 && hour <= 12 && !hourText.startsWith("0")) {
        const clock = to24Hour(hour, {
          meridiem: meridiem ?? rest.match(/오전|오후/)?.[0],
          before,
          text: rest,
        });
        hour = clock.hour;
        if (clock.nextDay) date.setDate(date.getDate() + 1);
      }
    }
  }

  const title = rest.replace(/\s+/g, " ").trim() || "새 일정";

  return { error, date, hour, min, cat, title, allDay, repeat };
}

export const fmtDate = (d: Date) =>
  `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;

export const fmtTime = (h: number, m: number) => {
  const ampm = h < 12 ? "오전" : "오후";
  const hh = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${hh}:${String(m).padStart(2, "0")}`;
};

/** 상세 폼에서는 1시간 뒤를 기본 종료로 삼되, 다음 날로 넘어가면 비워 둔다. */
export function eventFormTimes(parsed: ParsedEvent) {
  if (parsed.error || parsed.allDay) return { startTime: "", endTime: "" };
  const hm = (hour: number) =>
    `${String(hour).padStart(2, "0")}:${String(parsed.min).padStart(2, "0")}`;
  return {
    startTime: hm(parsed.hour),
    endTime: parsed.hour < 23 ? hm(parsed.hour + 1) : "",
  };
}

export function eventTimeError(
  allDay: boolean,
  start: string,
  end: string,
): { field: "start" | "end"; message: string } | null {
  if (allDay || !end) return null;
  if (!start) return { field: "start", message: "시작 시간을 적어 주세요" };
  if (end <= start) return { field: "end", message: "끝나는 시간이 시작보다 늦어야 해요" };
  return null;
}
