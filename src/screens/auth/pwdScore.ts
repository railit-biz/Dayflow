import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";

/** 비밀번호 강도 0–3: 최소 길이 이상 / 대·소문자 섞임 / 숫자+기호 */
export const pwdScore = (p: string): number => {
  let s = 0;
  if (p.length >= MIN_PASSWORD_LENGTH) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
};
