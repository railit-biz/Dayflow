import { Icon } from "@/components/Icon";
import { Button, Card, Field, Notice } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";
import { formatProviderLabel, providerAccountUrl } from "@/lib/auth/hasPassword";
import type { PasswordField } from "./passwordCheck";
import type { PasswordForm } from "./usePasswordForm";
import styles from "./sections.module.css";

export interface PasswordCardProps {
  form: PasswordForm;
  /** 연결된 로그인 수단 (["google"]) */
  providers: readonly string[];
}

export const PasswordCard = ({ form, providers }: PasswordCardProps) => {
  const { values, edit, submit, busy, message, authed, checking, socialOnly, disabled, canSubmit } = form;
  const input = (field: PasswordField, autoComplete: string, placeholder?: string) => (
    <input type="password" value={values[field]} onChange={(e) => edit(field, e.target.value)}
      placeholder={placeholder} autoComplete={autoComplete} disabled={disabled} />
  );
  const error = (field: PasswordField) => (message?.field === field ? message.text : undefined);

  return (
    <Card as="section" heading="비밀번호 변경">
      {socialOnly && <SocialNotice providers={providers} />}
      <form className={styles.passwordForm} aria-busy={busy || checking} onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}>
        <Field label="현재 비밀번호" error={error("current")}>
          {input("current", "current-password", "변경 전 본인 확인")}
        </Field>
        <div className={styles.pair}>
          <Field label="새 비밀번호" error={error("new")}>
            {input("new", "new-password", `${MIN_PASSWORD_LENGTH}자 이상`)}
          </Field>
          <Field label="새 비밀번호 확인" error={error("confirm")}>{input("confirm", "new-password")}</Field>
        </div>
        <div className={styles.formFoot}>
          {!authed && <p className={styles.status}>로그인 후 변경할 수 있어요.</p>}
          {authed && checking && <p className={styles.status} role="status">로그인 방법을 확인하고 있어요…</p>}
          {message && !message.field && (
            <p role={message.ok ? "status" : "alert"} className={cx(styles.status, !message.ok && styles.error)}>{message.text}</p>
          )}
          <Button type="submit" variant="primary" disabled={!canSubmit}>{busy ? "변경 중…" : "비밀번호 변경"}</Button>
        </div>
      </form>
    </Card>
  );
};

/** 소셜 로그인만 쓰는 계정은 여기서 바꿀 비밀번호가 없어 그 계정의 설정으로 안내한다. */
const SocialNotice = ({ providers }: { providers: readonly string[] }) => {
  const names = providers.map(formatProviderLabel).join(" · ") || "소셜";
  // 주소를 아는 첫 계정 하나만 잇는다.
  const linked = providers.find((provider) => providerAccountUrl(provider));
  const url = linked ? providerAccountUrl(linked) : null;
  const linkName = linked ? formatProviderLabel(linked) : "";
  return (
    <Notice role="note" icon={<Icon name="info" size={18} />} className={styles.socialNotice}>
      {names} 계정으로 로그인 중이라 이 앱에는 비밀번호가 없어요. 비밀번호는 {names} 계정 설정에서 관리해주세요.
      {url && (
        <>
          {" "}
          <a href={url} target="_blank" rel="noreferrer" aria-label={`${linkName} 계정 설정 열기, 비밀번호 관리 (새 창)`}>
            {linkName} 계정 설정 열기 ↗
          </a>
        </>
      )}
    </Notice>
  );
};
