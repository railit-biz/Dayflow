import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";

export type PasswordField = "current" | "new" | "confirm";

export interface PasswordMessage {
  ok: boolean;
  text: string;
  /** 문제가 있는 칸. 없으면 버튼 옆에 보여 준다. */
  field?: PasswordField;
}

/** 서버에 보내기 전에 새 비밀번호를 확인한다. 문제가 없으면 null. */
export function checkNewPassword(password: string, confirm: string): PasswordMessage | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, field: "new", text: `새 비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 적어 주세요.` };
  }
  return password === confirm ? null : { ok: false, field: "confirm", text: "두 비밀번호가 일치하지 않아요." };
}
