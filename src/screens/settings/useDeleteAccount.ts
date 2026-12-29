import { useRef, useState } from "react";
import type { AuthView } from "@/data/auth";
import type { AuthMethodsView } from "@/lib/auth/hasPassword";
import { canDeleteAccount } from "./deleteAccountCheck";

/** 본인 확인 뒤 계정을 삭제한다. 처리하는 동안에는 닫거나 다시 보낼 수 없다. */
export function useDeleteAccount(
  { reauthenticate, deleteAccount }: Pick<AuthView, "reauthenticate" | "deleteAccount">,
  { hasPassword, loading }: Pick<AuthMethodsView, "hasPassword" | "loading">,
  { onClose, onDeleted }: { onClose: () => void; onDeleted: () => void },
) {
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);

  const socialOnly = !loading && !hasPassword;
  const canSubmit = !busy && !loading && canDeleteAccount({ confirmText, password, socialOnly });

  const submit = async () => {
    if (!canSubmit || pending.current) return;
    pending.current = true;
    setError(null);
    setBusy(true);
    try {
      if (!socialOnly) {
        const reauth = await reauthenticate(password);
        if (!reauth.ok) {
          setError(reauth.message ?? "재인증에 실패했어요.");
          return;
        }
      }
      const result = await deleteAccount();
      if (!result.ok) {
        setError(result.message ?? "탈퇴에 실패했어요.");
        return;
      }
      onDeleted();
    } catch {
      setError("계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const close = () => { if (!pending.current) onClose(); };

  return { password, setPassword, confirmText, setConfirmText, busy, checking: loading, error, socialOnly, canSubmit, submit, close };
}

export type DeleteAccountState = ReturnType<typeof useDeleteAccount>;
