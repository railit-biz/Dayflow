export const DELETE_CONFIRM_WORD = "삭제";

/** 확인 문구를 적었고, 비밀번호가 있는 계정이면 비밀번호도 적었는지. */
export function canDeleteAccount({ confirmText, password, socialOnly }: {
  confirmText: string;
  password: string;
  socialOnly: boolean;
}): boolean {
  return confirmText.trim() === DELETE_CONFIRM_WORD && (socialOnly || password.length > 0);
}
