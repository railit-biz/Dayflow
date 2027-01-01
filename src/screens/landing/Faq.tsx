import { Icon } from "@/components/Icon";
import { googleConfigFromEnv } from "@/lib/google-calendar/config";
import page from "./LandingPage.module.css";
import s from "./Faq.module.css";

// 구글 캘린더는 키를 넣은 배포에서만 열린다. 빌드할 때 정한다.
const CONNECTIONS = googleConfigFromEnv()
  ? "구글 캘린더를 연결하면 구글 일정을 캘린더와 홈에서 함께 볼 수 있어요. 읽기만 하고 구글 일정을 고치지 않아요. 노션 연동은 아직 없어요."
  : "아직은 연동 기능이 없어요. 대신 기록은 CSV·JSON 파일로 내보낼 수 있어요.";

const ITEMS = [
  { q: "무료로 시작할 수 있나요?", a: "가계부, 일정, 메모, 구독 관리는 무료로 시작할 수 있어요. 가입할 때 카드 등록은 필요 없어요." },
  { q: "데이터는 어디에 저장되나요?", a: "클라우드 데이터베이스에 내 계정의 기록으로 저장되고, 다른 사용자는 볼 수 없어요. 설정의 데이터 메뉴에서 거래 내역은 CSV로, 일정과 메모 등 주요 기록은 JSON으로 내려받을 수 있어요." },
  { q: "다른 앱(노션, 구글 캘린더)과 연동되나요?", a: CONNECTIONS },
  { q: "휴대폰에서도 쓸 수 있나요?", a: "네. 휴대폰 브라우저로 접속하면 모바일 화면으로 바뀌고, 홈 화면에 추가하면 앱처럼 열 수 있어요." },
  { q: "탈퇴하면 기록은 어떻게 되나요?", a: "설정에서 회원 탈퇴를 하면 계정과 모든 기록이 바로 삭제되고 되돌릴 수 없어요. 필요한 기록은 탈퇴 전에 내보내기로 받아 두세요." },
] as const;

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={s.faq}>
      <h2 id="faq-title" className={page.title}>자주 묻는 질문.</h2>
      <div className={s.list}>
        {ITEMS.map((item, index) => (
          <details key={item.q} className={s.item} open={index === 0}>
            <summary className={s.question}>
              {item.q}
              <Icon name="chevronDown" size={18} />
            </summary>
            <p className={s.answer}>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
