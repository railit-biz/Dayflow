// 9개 섹션 정의 — 주소(?tab=)와 검색이 함께 쓰는 단일 소스.
// sub · keywords 는 화면에 보이지 않고, 섹션 안의 개별 설정 이름까지 검색되게 한다.
export const SETTINGS_SECTIONS = [
  { id: "profile", label: "프로필", sub: "이름 · 이메일 · 사진", keywords: "프로필 이름 이메일 사진 아바타 닉네임" },
  { id: "appearance", label: "테마 · 외관", sub: "다크 모드 · 색상", keywords: "테마 외관 다크 모드 라이트 포인트 컬러 색상 글자 크기 달력 홈 화면" },
  { id: "ledger", label: "가계부 설정", sub: "월급일 · 예산 · 통화", keywords: "가계부 월급일 급여 카테고리 통화 예산 한도 정기결제 자동분류 주기" },
  { id: "notifications", label: "알림", sub: "푸시 · 이메일 · 사운드", keywords: "알림 푸시 이메일 사운드 리마인더 방해금지 포모도로 마감 일정" },
  { id: "connections", label: "연동", sub: "구글 캘린더", keywords: "연동 연결 구글 google 캘린더 일정 외부" },
  { id: "tools", label: "도구 설정", sub: "타이머 · 메모 기본값", keywords: "도구 타이머 포모도로 집중 휴식 메모 스티커 기본값" },
  { id: "security", label: "보안 · 잠금", sub: "비밀번호 · 생체 인증", keywords: "보안 잠금 비밀번호 패스워드 생체 지문 페이스 2단계 2fa otp 인증" },
  { id: "data", label: "데이터", sub: "백업 · 내보내기 · 삭제", keywords: "데이터 백업 내보내기 csv json 다운로드 삭제 탈퇴 계정삭제 export" },
  { id: "account", label: "계정 · 결제", sub: "플랜 · 청구", keywords: "계정 결제 플랜 구독 pro 프로 업그레이드 청구 요금 비교" },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export type SettingsSectionId = SettingsSection["id"];

/** 바꾸면 바로 저장되는 설정만 있는 섹션. 나머지는 저장 단추가 있거나 바꿀 것이 없다. */
export const savesInstantly = (id: SettingsSectionId) => id === "appearance" || id === "ledger" || id === "notifications";

/** 주소의 tab 값. 없거나 모르는 값이면 프로필. */
export function settingsSectionId(tab: string | null): SettingsSectionId {
  return SETTINGS_SECTIONS.find((section) => section.id === tab)?.id ?? "profile";
}

export function filterSettingsSections(query: string): readonly SettingsSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return SETTINGS_SECTIONS;
  return SETTINGS_SECTIONS.filter(({ label, sub, keywords }) => `${label} ${sub} ${keywords}`.toLowerCase().includes(q));
}
