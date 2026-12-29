import Link from "next/link";
import { Brand } from "@/components/Brand";
import { LEGAL_INFO, LEGAL_LABEL, PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { LOGIN_HREF, PRODUCT_LINKS, SIGNUP_HREF, type LandingLink } from "./links";
import s from "./LandingFooter.module.css";

// 실제로 열리는 곳만 링크한다. 고객센터는 창구가 생기면 추가.
const GROUPS: ReadonlyArray<{ title: string; links: readonly LandingLink[] }> = [
  { title: "제품", links: PRODUCT_LINKS },
  {
    title: "시작하기",
    links: [
      { href: SIGNUP_HREF, label: "회원가입" },
      { href: LOGIN_HREF, label: "로그인" },
      { href: "/forgot", label: "비밀번호 찾기" },
    ],
  },
  { title: "도움말", links: [{ href: "#faq", label: "자주 묻는 질문" }] },
];

// 전자상거래법에 따라 첫 화면에 보여 주는 사업자 정보. 비어 있는 항목은 건너뛴다.
const BUSINESS_FIELDS = ["company", "representative", "businessNumber", "mailOrderNumber", "address", "phone", "email"] as const;

export function LandingFooter() {
  return (
    <footer className={s.footer}>
      <div className={s.inner}>
        <div className={s.brand}>
          <Brand href="#top" />
          <p>종이 위의 자유로움을, 디지털의 가벼움으로. 매일 쓰는 도구일수록 더 다정해야 한다고 믿어요.</p>
        </div>
        {GROUPS.map((group) => (
          <nav key={group.title} className={s.group} aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
        <div className={s.legal}>
          <div className={s.legalLinks}>
            <span>© 2026 Dayflow</span>
            <Link href={TERMS_PATH}>이용약관</Link>
            <Link href={PRIVACY_PATH}>개인정보처리방침</Link>
          </div>
          <ul className={s.business} aria-label="사업자 정보">
            {BUSINESS_FIELDS.filter((key) => LEGAL_INFO[key]).map((key) => (
              <li key={key}>{LEGAL_LABEL[key]} {LEGAL_INFO[key]}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
