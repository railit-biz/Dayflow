// 플랜·연동 화면과 결제·연결 복귀 확인에서 공유하는 캐시 키.
export const queryKeys = {
  userPlan: ["userPlan"] as const,
  billing: ["billing"] as const,
  // billing 을 무효화하면 결제 내역도 함께 새로 읽는다.
  payments: ["billing", "payments"] as const,
  googleCalendar: ["google-calendar", "connection"] as const,
  googleEvents: ["google-calendar", "events"] as const,
};
