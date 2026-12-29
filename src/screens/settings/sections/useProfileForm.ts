import { useRef, useState } from "react";
import type { AuthView } from "@/data/auth";

/** 이름 수정. 다른 설정과 달리 저장을 눌러야 바뀐다. */
export function useProfileForm({ user, updateDisplayName }: Pick<AuthView, "user" | "updateDisplayName">) {
  const fallback = user?.email?.split("@")[0] ?? "방문자";
  const current = user?.displayName ?? fallback;
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const pending = useRef(false);

  const value = draft ?? current;
  const canSave = !!user && !saving && value.trim() !== current && value.trim().length > 0;

  const save = async () => {
    if (!canSave || pending.current) return;
    pending.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const result = await updateDisplayName(value.trim());
      if (result.ok) setDraft(null);
      setMessage({ ok: result.ok, text: result.ok ? "저장됐어요." : (result.message ?? "저장에 실패했어요.") });
    } catch {
      setMessage({ ok: false, text: "이름을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const edit = (next: string) => {
    setDraft(next);
    setMessage(null);
  };

  return { current, fallback, value, edit, save, saving, canSave, message };
}

export type ProfileForm = ReturnType<typeof useProfileForm>;
