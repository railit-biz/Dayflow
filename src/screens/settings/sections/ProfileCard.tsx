import { Avatar, Button, Card, Field } from "@/components/ui";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import type { AuthUser } from "@/data/auth";
import { SettingRow } from "../SettingRow";
import row from "../SettingRow.module.css";
import type { ProfileForm } from "./useProfileForm";
import styles from "./sections.module.css";

export interface ProfileCardProps {
  user: Pick<AuthUser, "email" | "avatarUrl"> | null;
  planLabel: string;
  form: ProfileForm;
}

export const ProfileCard = ({ user, planLabel, form }: ProfileCardProps) => {
  const { current, fallback, value, edit, save, saving, canSave, message } = form;
  return (
    <Card as="section" aria-label="프로필" className={row.card}>
      <h2 className={accessibility.visuallyHidden}>프로필</h2>
      <div className={styles.hero}>
        <Avatar name={current} src={user?.avatarUrl} size={64} />
        <div className={styles.who}>
          <p className={styles.name}>{current}</p>
          <p className={styles.sub}>{planLabel}</p>
        </div>
      </div>
      <SettingRow
        label="이름"
        sub={<>대시보드 인사말과 사이드바에 표시돼요.<br />이름은 저장을 눌러야 바뀌어요.</>}
        controlWidth={312}
      >
        <div className={styles.nameForm}>
          <Field label="이름" hideLabel className={styles.grow} error={message?.ok === false ? message.text : undefined}>
            <input
              value={value}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) void save();
              }}
              placeholder={fallback}
              autoComplete="nickname"
              disabled={!user || saving}
            />
          </Field>
          <Button variant="primary" onClick={() => void save()} disabled={!canSave}>
            {saving ? "저장 중…" : "저장"}
          </Button>
        </div>
        {message?.ok && <p role="status" className={styles.status}>{message.text}</p>}
      </SettingRow>
      <SettingRow label="이메일" sub="로그인에 쓰는 주소라 여기서는 바꿀 수 없어요" controlWidth={312}>
        <span className={styles.value}>{user?.email ?? "비로그인"}</span>
      </SettingRow>
    </Card>
  );
};
