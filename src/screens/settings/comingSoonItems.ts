// 섹션별 준비중 항목. 저장하는 곳이 생기면 여기서 빼고 SettingRow 로 옮긴다.
import type { ComingSoonGroup } from "./ComingSoonCard";

const OFF = "꺼짐";

export const APPEARANCE_SOON: readonly ComingSoonGroup[] = [
  { items: [{ label: "글자 크기", sub: "앱 전체 기준", value: "보통" }] },
];

export const LEDGER_SOON: readonly ComingSoonGroup[] = [
  {
    items: [
      { label: "가계부 주기 시작일", sub: "한 달 통계의 시작점", value: "매월 1일" },
      { label: "주말일 때 처리", sub: "월급일이 주말/공휴일이면", value: "앞당겨서 입금" },
      { label: "월 예산 알림", sub: "예산의 85% 도달 시 알림", value: OFF },
      { label: "기본 통화", sub: "지금은 원(₩)만 지원해요", value: "원 (₩)" },
      { label: "천 단위 표기", sub: "₩1,000,000 vs 1백만", value: "콤마 (1,000,000)" },
      { label: "자동 카테고리 인식", sub: "가맹점명으로 카테고리 자동 분류", value: OFF },
      { label: "정기 결제 자동 등록", sub: "동일 금액 반복 시 구독으로 추정", value: OFF },
      { label: "카테고리 관리" },
    ],
  },
];

export const NOTIFICATIONS_SOON: readonly ComingSoonGroup[] = [
  {
    title: "푸시 · 이메일",
    items: [
      { label: "포모도로 종료", sub: "집중 / 휴식 끝났을 때 알림", value: OFF },
      { label: "할 일 마감 임박", sub: "마감 1시간 전 알림", value: OFF },
      { label: "일정 시작 전", sub: "일정 15분 전 미리 알림", value: OFF },
      { label: "이메일 요약", sub: "주간 활동 요약 메일", value: OFF },
    ],
  },
  {
    title: "방해 금지 시간",
    items: [
      { label: "시작 시간", value: "오후 10:00" },
      { label: "종료 시간", value: "오전 7:00" },
    ],
  },
];

/** 집중·휴식 시간은 실제 타이머의 값을 받는다. */
export const toolsSoon = (minutes: { focus: number; break: number }): readonly ComingSoonGroup[] => [
  {
    title: "포모도로 기본값",
    items: [
      { label: "집중 시간", value: `${minutes.focus}분` },
      { label: "짧은 휴식", value: `${minutes.break}분` },
      { label: "긴 휴식", value: "15분" },
      { label: "자동으로 다음 세션 시작", value: OFF },
    ],
  },
  { title: "스티커 메모", items: [{ label: "새 메모 기본 색상", value: "노랑" }] },
];

export const SECURITY_SOON: readonly ComingSoonGroup[] = [
  {
    title: "앱 잠금",
    items: [
      { label: "앱 진입 시 잠금", sub: "시작할 때 인증 요구", value: OFF },
      { label: "거래 화면 잠금", sub: "거래 화면만 별도 잠금", value: OFF },
      { label: "자동 잠금 시간", value: "5분 후" },
    ],
  },
  {
    title: "인증",
    items: [
      { label: "생체 인증", sub: "Face ID / 지문", value: OFF },
      { label: "2단계 인증", sub: "이메일 OTP", value: OFF },
    ],
  },
];

export const DATA_SOON: readonly ComingSoonGroup[] = [
  {
    items: [
      { label: "자동 백업", sub: "매일 자정 클라우드에 저장", value: OFF },
      { label: "모든 메모 삭제", sub: "복구할 수 없어요" },
    ],
  },
];
