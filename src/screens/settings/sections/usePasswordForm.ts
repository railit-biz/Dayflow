import { useRef, useState } from "react";
import type { AuthView } from "@/data/auth";
import type { AuthMethodsView } from "@/lib/auth/hasPassword";
import { checkNewPassword, type PasswordField, type PasswordMessage } from "./passwordCheck";

const EMPTY: Record<PasswordField, string> = { current: "", new: "", confirm: "" };

/**
 * 비밀번호 변경. 이메일/비밀번호로 가입한 계정만 할 수 있다.
 * 소셜 로그인만 쓰는 계정은 바꿀 비밀번호가 없어 칸을 잠근다.
 */
export function usePasswordForm(
  { status, updatePassword, reauthenticate }: Pick<AuthView, "status" | "updatePassword" | "reauthenticate">,
  { hasPassword, loading }: Pick<AuthMethodsView, "hasPassword" | "loading">,
) {
  const [values, setValues] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<PasswordMessage | null>(null);
  const pending = useRef(false);

  const authed = status === "authed";
  // 조회 전에는 비밀번호가 있다고 보고 안내를 띄우지 않는다. 폼은 확인이 끝날 때까지 잠근다.
  const socialOnly = !loading && !hasPassword;
  const disabled = !authed || busy || loading || socialOnly;
  const canSubmit = !disabled && Object.values(values).every((value) => value.length > 0);

  const edit = (field: PasswordField, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setMessage(null);
  };
  const submit = async () => {
    if (!canSubmit || pending.current) return;
    const problem = checkNewPassword(values.new, values.confirm);
    setMessage(problem);
    if (problem) return;
    pending.current = true;
    setBusy(true);
    try {
      const reauth = await reauthenticate(values.current);
      if (!reauth.ok) {
        setMessage({ ok: false, field: "current", text: reauth.message ?? "현재 비밀번호를 확인해 주세요." });
        return;
      }
      const result = await updatePassword(values.new, values.current);
      if (!result.ok) {
        setMessage({ ok: false, text: result.message ?? "변경에 실패했어요." });
        return;
      }
      setValues(EMPTY);
      setMessage({ ok: true, text: "비밀번호가 변경되었어요." });
    } catch {
      setMessage({ ok: false, text: "비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요." });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return { values, edit, submit, busy, message, authed, checking: loading, socialOnly, disabled, canSubmit };
}

export type PasswordForm = ReturnType<typeof usePasswordForm>;
