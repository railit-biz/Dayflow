export interface ProfilePlanState {
  signedIn: boolean;
  isLoading: boolean;
  isPro: boolean;
  isError: boolean;
}

/** 프로필의 플랜 이름. 사이드바와 같은 규칙으로, 플랜을 모르는 동안에는 단정하지 않는다. */
export function profilePlanLabel({ signedIn, isLoading, isPro, isError }: ProfilePlanState): string {
  if (!signedIn) return "로그인 필요";
  if (isLoading) return "플랜 확인 중";
  if (isPro) return "Pro 플랜";
  return isError ? "플랜 확인 실패" : "무료 플랜";
}
