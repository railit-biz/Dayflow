import { Button, Field } from "@/components/ui";
import { formatProviderLabel } from "@/lib/auth/hasPassword";
import { DELETE_CONFIRM_WORD } from "./deleteAccountCheck";
import type { DeleteAccountState } from "./useDeleteAccount";
import styles from "./DeleteAccountForm.module.css";

export interface DeleteAccountFormProps {
  state: DeleteAccountState;
  /** 연결된 로그인 수단 (["google"]) */
  providers: readonly string[];
  /** 자동결제가 이어지는 계정에만 보이는 안내 */
  billingNotice: string | null;
}

/** 계정 삭제 모달의 내용. */
export function DeleteAccountForm({ state, providers, billingNotice }: DeleteAccountFormProps) {
  const { password, setPassword, confirmText, setConfirmText, busy, checking, error, socialOnly, canSubmit, submit, close } = state;
  return (
    <>
      <div className="modal-head">
        <div>
          <h2>정말 계정을 삭제할까요?</h2>
          <small>되돌릴 수 없는 작업이에요</small>
        </div>
      </div>
      <div className="modal-body">
        <p className={styles.text}>
          가계부·메모·일정 등 <b>모든 데이터가 영구 삭제</b>되며 복구할 수 없어요. 계속하려면 아래에{" "}
          <b>{DELETE_CONFIRM_WORD}</b> 를 입력
          {socialOnly ? "해 주세요." : "하고 현재 비밀번호로 본인 확인을 해 주세요."}
        </p>
        {billingNotice && <p className={styles.text} role="status">{billingNotice}</p>}
        {socialOnly && (
          <p className={styles.note}>
            {providers.map(formatProviderLabel).join(" · ") || "소셜"} 계정으로 로그인 중이라 비밀번호가 없어요.
            {" "}로그인된 상태 자체가 본인 확인이라 확인 문구만 입력하면 바로 삭제돼요.
          </p>
        )}
        <Field label="확인 문구">
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
            placeholder={`"${DELETE_CONFIRM_WORD}" 입력`} disabled={busy || checking} autoComplete="off" />
        </Field>
        {!socialOnly && (
          <Field label="현재 비밀번호">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              disabled={busy || checking} autoComplete="current-password" />
          </Field>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>
      <div className="modal-foot">
        <Button variant="ghost" onClick={close} disabled={busy}>취소</Button>
        <Button variant="danger" onClick={() => void submit()} disabled={!canSubmit}>
          {busy ? "삭제 중…" : checking ? "확인 중…" : "영구 삭제"}
        </Button>
      </div>
    </>
  );
}
