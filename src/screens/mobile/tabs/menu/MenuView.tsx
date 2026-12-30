import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Avatar, Card, Row, Switch } from "@/components/ui";
import { formatAmount } from "@/lib/format";
import { MenuGroup, MenuRow } from "./MenuGroup";
import { PAYDAY_OPTIONS } from "./payday";
import styles from "../Menu.module.css";

export type MenuRoute = "subs" | "theme" | "salary" | "loan";

export interface MenuViewProps {
  name: string;
  email: string;
  /** 플랜 이름. 확인 전이거나 확인할 수 없으면 null */
  plan: string | null;
  activeSubs: number;
  /** 월 환산 합계 */
  monthlyCost: number;
  reminders: boolean;
  payday: string;
  /** 이미지 도구를 공개했는지 */
  imageTools: boolean;
  onReminders: (on: boolean) => void;
  onPayday: (value: string) => void;
  onNavigate: (route: MenuRoute) => void;
  onProfile: () => void;
}

export function MenuView({
  name, email, plan, activeSubs, monthlyCost, reminders, payday, imageTools,
  onReminders, onPayday, onNavigate, onProfile,
}: MenuViewProps) {
  return (
    <div className={styles.wrap}>
      <Card padding="none" className={styles.profile}>
        <Row
          height={68}
          className={styles.profileRow}
          onClick={onProfile}
          leading={<Avatar name={name} size={48} fallback="나" />}
          title={<span className={styles.name}>{name}</span>}
          sub={plan ? `${email} · ${plan}` : email}
          trailing={<Icon name="chevronRight" size={16} />}
        />
      </Card>

      <MenuGroup title="설정">
        <MenuRow
          icon="repeat"
          title="구독 관리"
          sub={activeSubs ? `${activeSubs}개 사용 중 · 매달 ${formatAmount(monthlyCost)}` : "구독을 추가해 보세요"}
          onClick={() => onNavigate("subs")}
        />
        <MenuRow
          icon="bell"
          title={<label htmlFor="m-menu-reminders" className={styles.cover}>구독 결제 알림</label>}
          sub={<span id="m-menu-reminders-sub">결제 3일 전부터 당일까지 홈에 표시</span>}
          trailing={
            <Switch
              id="m-menu-reminders"
              aria-label="정기 구독 결제 알림"
              aria-describedby="m-menu-reminders-sub"
              checked={reminders}
              onChange={onReminders}
            />
          }
        />
        <MenuRow
          icon="wallet"
          title={<label htmlFor="m-menu-payday">월급일</label>}
          sub={<span id="m-menu-payday-sub">홈의 남은 예산 기준</span>}
          trailing={
            <span className={styles.payday}>
              <select
                id="m-menu-payday"
                className={styles.select}
                aria-describedby="m-menu-payday-sub"
                value={payday}
                onChange={(event) => onPayday(event.target.value)}
              >
                {PAYDAY_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <Icon name="chevronDown" size={16} />
            </span>
          }
        />
        <MenuRow icon="moon" title="테마 · 모양" sub="다크 모드 · 포인트 컬러" onClick={() => onNavigate("theme")} />
      </MenuGroup>

      <section aria-labelledby="m-menu-tools" className={styles.toolGroup}>
        <h2 id="m-menu-tools" className={styles.heading}>도구</h2>
        <ul className={styles.tools}>
          {imageTools && (
            <>
              <li><Tool href="/tools/crop" icon="crop" title="이미지 자르기" sub="빠른 크롭과 내보내기" /></li>
              <li><Tool href="/tools/pdf" icon="pdf" title="이미지 → PDF" sub="여러 이미지를 한 파일로" /></li>
            </>
          )}
          <li><Tool onClick={() => onNavigate("salary")} icon="coin" title="연봉 계산기" sub="실수령액 · 4대 보험" /></li>
          <li><Tool onClick={() => onNavigate("loan")} icon="calculator" title="대출 이자 계산기" sub="월 상환액 · 총 이자" /></li>
        </ul>
      </section>
    </div>
  );
}

type ToolProps = { icon: string; title: string; sub: string } & (
  | { href: string; onClick?: undefined }
  | { href?: undefined; onClick: () => void }
);

function Tool({ icon, title, sub, href, onClick }: ToolProps) {
  const body = (
    <>
      <span className={styles.toolIcon}><Icon name={icon} size={20} /></span>
      <span className={styles.toolText}>
        <b>{title}</b>
        <small>{sub}</small>
      </span>
    </>
  );
  return href !== undefined
    ? <Link href={href} className={styles.tool}>{body}</Link>
    : <button type="button" className={styles.tool} onClick={onClick}>{body}</button>;
}
