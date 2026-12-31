import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { MenuGroup, MenuRow } from "@/screens/mobile/tabs/menu/MenuGroup";
import styles from "../Profile.module.css";

export interface AccountMenuProps {
  name: string;
  email: string;
  /** 실제 계정으로 로그인했는지. 데모·체험에서는 비밀번호를 바꿀 수 없다. */
  liveAccount: boolean;
  onEditProfile: () => void;
  onChangePassword: () => void;
}

export function AccountMenu({ name, email, liveAccount, onEditProfile, onChangePassword }: AccountMenuProps) {
  return (
    <MenuGroup title="계정">
      <MenuRow icon="user" title="이름" sub={name} onClick={onEditProfile} />
      {email && <MenuRow icon="link" title="로그인 이메일" sub={email} />}
      {liveAccount && (
        <MenuRow icon="settings" title="비밀번호 변경" sub="이메일로 재설정 링크를 받아요" onClick={onChangePassword} />
      )}
    </MenuGroup>
  );
}

export interface DataMenuProps {
  sync: { sub: string; state: string };
  txnCount: number;
  onExport: () => void;
}

export function DataMenu({ sync, txnCount, onExport }: DataMenuProps) {
  return (
    <MenuGroup title="데이터">
      <MenuRow icon="upload" title="저장" sub={sync.sub} trailing={<b className={styles.state}>{sync.state}</b>} />
      <MenuRow
        icon="download"
        title="거래 내역 내보내기"
        sub={txnCount ? `CSV 파일 · ${txnCount.toLocaleString("ko-KR")}건` : "내보낼 거래가 없어요"}
        onClick={onExport}
        disabled={txnCount === 0}
        trailing={null}
      />
    </MenuGroup>
  );
}

export function AppMenu({ supportEmail, version }: { supportEmail: string; version: string }) {
  return (
    <MenuGroup title="앱 정보">
      <MenuRow icon="mail" title="문의하기" sub={supportEmail} href={`mailto:${supportEmail}`} />
      <MenuRow icon="note" title="이용약관" href={TERMS_PATH} external />
      <MenuRow icon="shield" title="개인정보처리방침" href={PRIVACY_PATH} external />
      <MenuRow icon="sparkle" title="버전" trailing={<span className={styles.version}>v{version}</span>} />
    </MenuGroup>
  );
}

/** 로그아웃과 계정 삭제. 잘못 누르지 않게 카드를 나눈다. */
export function ExitMenus({ liveAccount, onSignOut, onDelete }: {
  liveAccount: boolean;
  onSignOut: () => void;
  onDelete: () => void;
}) {
  return (
    <div className={styles.exit}>
      <MenuGroup>
        <MenuRow icon="logout" title="로그아웃" onClick={onSignOut} trailing={null} />
      </MenuGroup>
      {liveAccount && (
        <MenuGroup>
          <MenuRow
            danger
            icon="trash"
            title="계정 삭제"
            sub="모든 기록이 지워지고 되돌릴 수 없어요"
            onClick={onDelete}
            trailing={null}
          />
        </MenuGroup>
      )}
    </div>
  );
}
