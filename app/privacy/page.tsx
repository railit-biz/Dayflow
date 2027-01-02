import type { Metadata } from "next";
import { googleConfigFromEnv } from "@/lib/google-calendar/config";
import { isLegalReady, legalValue } from "@/lib/legal";
import { LegalItems, LegalPage, LegalSection } from "@/screens/legal/LegalPage";

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "Dayflow가 모으는 정보와 쓰는 곳, 보관 기간, 삭제 방법",
  ...(isLegalReady() ? {} : { robots: { index: false, follow: false } }),
};

// 오류 수집은 DSN 을 넣은 배포에서만 켜진다. 켜진 배포의 문서에만 나오게 해 실제와 맞춘다.
const usesSentry = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);
// 구글 캘린더 연동도 키를 넣은 배포에서만 열린다.
const usesGoogleCalendar = googleConfigFromEnv() !== null;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="개인정보처리방침"
      summary={[
        "가입 정보와 직접 적은 기록을 저장해요. 광고에 쓰거나 팔지 않아요.",
        "결제에 쓰는 카드번호는 카카오페이가 관리하고, Dayflow는 받지 않아요.",
        "탈퇴하면 기록을 지워요. 법으로 보관해야 하는 결제 기록만 정해진 기간 동안 남겨요.",
      ]}
    >
      <LegalSection title="1. 모으는 정보와 쓰는 이유">
        <LegalItems items={[
          { name: "가입할 때", body: "이름, 이메일, 비밀번호(알아볼 수 없게 바꿔 저장). 구글로 가입하면 구글 계정의 이름, 이메일, 프로필 사진. 회원을 확인하고 로그인과 안내 메일에 써요." },
          { name: "직접 적은 기록", body: "거래와 예산, 정기구독, 일정, 메모, 체크리스트, 하루 기록, 고정 정보, 저축 목표, 화면 설정. 기록을 저장하고 보여 주는 데 써요." },
          { name: "Pro를 구독할 때", body: "결제 수단 이름(카카오페이와 연결한 카드 이름), 자동결제용 키, 결제 금액·일시·결과. 결제와 해지, 환불에 써요. 카카오페이로 바꾸기 전에 카드를 등록했다면 카드사와 카드 종류, 카드 끝번호가 남아 있을 수 있어요. 전체 카드번호는 받지 않아요." },
          ...(usesGoogleCalendar ? [{ name: "구글 캘린더를 연결할 때", body: "일정을 읽는 데 필요한 연결 키(암호화해 저장)와 구글 일정의 제목, 시간, 장소, 참석 여부. 일정은 캘린더와 홈에 보여 주는 데만 쓰고 저장하지 않아요. 연결을 끊거나 탈퇴하면 연결 키를 지워요." }] : []),
          { name: "자동으로 남는 정보", body: "IP 주소, 브라우저 종류, 접속 시각. 로그인 보안과 장애 확인에 써요." },
          ...(usesSentry ? [{ name: "오류와 속도 확인", body: "오류 내용, 회원 번호, 화면 주소, 브라우저 종류, 오류 직전의 화면 이동과 클릭. 일부 접속은 화면을 여는 데 걸린 시간도 모아요. 원인을 찾고 문의에 답하는 데 써요." }] : []),
        ]} />
        <p>이 정보는 회원과 맺은 이용 계약을 지키고 서비스를 안전하게 운영하는 데 필요해서 처리해요. 메모에는 주민등록번호, 카드번호, 비밀번호처럼 민감한 정보를 적지 않는 편이 안전해요. 메모 공유를 켜면 링크를 아는 사람은 누구나 그 메모의 제목과 본문, 마지막 수정일을 볼 수 있어요. 공유는 언제든 끌 수 있어요.</p>
      </LegalSection>
      {usesGoogleCalendar && (
        <LegalSection title="구글 캘린더 정보">
          <p>구글에서 받은 정보는 회원에게 일정을 보여 주는 데만 써요. 광고에 쓰거나 팔지 않고, 다른 곳에 넘기거나 인공지능 학습에 쓰지 않아요. 회원이 요청했거나 보안·법 때문에 필요한 때가 아니면 사람이 읽지 않아요. Dayflow가 구글 API에서 받은 정보를 쓰고 전달하는 방식은 <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API 서비스 사용자 데이터 정책</a>과 그 제한적 사용 요건을 따라요.</p>
        </LegalSection>
      )}
      <LegalSection title="2. 보관 기간">
        <p>회원으로 있는 동안 보관하고, 탈퇴하면 바로 지워요. 장애에 대비한 백업에 남은 사본은 백업 보관 기간이 끝나면 지워져요. 아래 기록은 법에 따라 따로 보관해요.</p>
        <LegalItems items={[
          { name: "계약·결제·환불 기록", body: "5년 (전자상거래법)" },
          { name: "불만·분쟁 처리 기록", body: "3년 (전자상거래법)" },
          { name: "접속 기록", body: "3개월 (통신비밀보호법)" },
        ]} />
      </LegalSection>
      <LegalSection title="3. 처리를 맡긴 곳">
        <p>회원의 정보를 다른 회사의 목적으로 제공하지 않아요. 서비스를 운영하는 데 필요한 일만 아래 회사에 맡겨요.</p>
        <LegalItems items={[
          { name: "Supabase", body: "로그인, 데이터 저장, 가입 확인·비밀번호 재설정 메일" },
          { name: "Vercel", body: "웹사이트와 서버 운영" },
          { name: "포트원", body: "카카오페이 등록과 결제, 취소 요청 전달" },
          { name: "카카오페이", body: "결제 수단 등록과 결제, 취소" },
          ...(usesSentry ? [{ name: "Sentry", body: "오류와 속도 기록 수집" }] : []),
        ]} />
      </LegalSection>
      <LegalSection title="4. 해외 회사가 처리하는 정보">
        <p>아래 회사는 해외 회사예요. 이용 계약을 지키는 데 필요해서, 서비스를 쓰는 동안 암호화된 통신으로 전달해요. 원하지 않으면 가입하지 않거나 탈퇴할 수 있지만, 그러면 서비스를 쓸 수 없어요.</p>
        <LegalItems items={[
          { name: "Supabase, Inc.", body: <>1번의 가입 정보, 기록, 구독·결제 정보, 접속 정보를 회원으로 있는 동안 보관해요. 보관 국가: {legalValue("databaseCountry")}. <a href="https://supabase.com/privacy" target="_blank" rel="noreferrer">회사 연락처와 처리방침</a></> },
          { name: "Vercel Inc. (미국)", body: <>화면을 보여 주고 요청을 처리하며 접속 정보를 정해진 기간 동안 보관해요. 서버는 서울 지역에서 실행해요. <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">회사 연락처와 처리방침</a></> },
          ...(usesSentry ? [{ name: "Functional Software, Inc. (Sentry, 미국)", body: <>1번의 오류와 속도 확인 정보를 정해진 기간 동안 보관해요. <a href="https://sentry.io/privacy/" target="_blank" rel="noreferrer">회사 연락처와 처리방침</a></> }] : []),
        ]} />
      </LegalSection>
      <LegalSection title="5. 쿠키와 브라우저 저장소">
        <p>로그인을 유지하는 쿠키와, 화면 설정이나 기억하기로 고른 이메일을 담는 브라우저 저장소를 써요. 광고용 쿠키는 쓰지 않아요. 브라우저 설정에서 지우거나 막을 수 있지만, 막으면 로그인할 수 없어요.</p>
      </LegalSection>
      <LegalSection title="6. 회원의 권리">
        <ul>
          <li>내 정보를 보고, 고치고, 지우고, 처리를 멈춰 달라고 요청할 수 있어요.</li>
          <li>기록은 앱에서 바로 고치거나 지울 수 있고, 설정에서 탈퇴할 수 있어요.</li>
          <li>앱에서 할 수 없는 요청은 아래 연락처로 보내 주세요. 10일 안에 답할게요.</li>
          <li>만 14세 미만은 가입할 수 없어요. 가입한 사실을 알게 되면 계정과 정보를 지워요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="7. 안전하게 지키는 방법">
        <ul>
          <li>통신을 암호화하고, 비밀번호는 원래 값을 알 수 없게 바꿔 저장해요.</li>
          <li>다른 회원의 기록은 볼 수 없도록 데이터베이스에서 막아요.</li>
          <li>자동결제용 키는 결제 서버만 읽을 수 있어요.</li>
        </ul>
        <p>지울 때는 되살릴 수 없는 방법으로 지워요.</p>
      </LegalSection>
      <LegalSection title="8. 문의와 도움받을 곳">
        <LegalItems items={[
          { name: "보호책임자", body: legalValue("privacyOfficer") },
          { name: "문의", body: `${legalValue("email")} · ${legalValue("phone")}` },
          { name: "개인정보침해신고센터", body: "국번 없이 118 · privacy.kisa.or.kr" },
          { name: "개인정보분쟁조정위원회", body: "1833-6972 · www.kopico.go.kr" },
        ]} />
      </LegalSection>
      <LegalSection title="9. 바뀌는 내용 알리기">
        <p>이 방침을 바꾸면 시행 7일 전에 알려요. 모으는 정보나 쓰는 이유처럼 중요한 내용은 30일 전에 알려요.</p>
      </LegalSection>
    </LegalPage>
  );
}
