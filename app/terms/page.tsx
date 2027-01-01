import type { Metadata } from "next";
import Link from "next/link";
import { MAX_CHARGE_FAILURES } from "@/lib/billing/cycle";
import { PRIVACY_PATH, isLegalReady, legalValue } from "@/lib/legal";
import { TRIAL_DAYS, priceLabel } from "@/lib/payments/pricing";
import { LegalItems, LegalPage, LegalSection } from "@/screens/legal/LegalPage";

export const metadata: Metadata = {
  title: "이용약관",
  description: "Dayflow 이용 조건과 Pro 결제·해지·환불 안내",
  ...(isLegalReady() ? {} : { robots: { index: false, follow: false } }),
};

export default function TermsPage() {
  return (
    <LegalPage
      title="이용약관"
      summary={[
        "만 14세 이상이면 가입할 수 있고, 기본 기능은 무료예요.",
        "직접 적은 기록은 회원의 것이에요.",
        `Pro는 카카오페이를 등록하면 ${TRIAL_DAYS}일 무료로 쓰고, 그 뒤 자동으로 결제돼요. 체험은 계정마다 한 번이에요.`,
        "언제든 해지할 수 있고, 해지하면 다음 결제가 되지 않아요.",
      ]}
    >
      <LegalSection title="1. 이 약관은">
        <p>{legalValue("company")}(이하 “회사”)가 운영하는 Dayflow를 이용할 때 회사와 회원이 지킬 내용을 정해요. 가입할 때 동의하면 적용돼요.</p>
      </LegalSection>
      <LegalSection title="2. 가입과 계정">
        <ul>
          <li>만 14세 이상만 가입할 수 있어요.</li>
          <li>이메일이나 구글 계정으로 가입해요. 본인의 정확한 정보를 적어 주세요.</li>
          <li>비밀번호는 직접 관리하고 다른 사람에게 알려 주지 마세요. 누군가 계정을 쓴 것 같으면 바로 알려 주세요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="3. 제공하는 기능">
        <ul>
          <li>가계부, 캘린더, 메모, 체크리스트, 정기구독 관리, 계산기를 제공해요. 일부 기능과 개수는 Pro에서만 쓸 수 있어요.</li>
          <li>Dayflow는 기록을 돕는 도구예요. 은행·카드사와 직접 연결하거나 돈을 보내지 않아요.</li>
          <li>계산기와 분석 결과는 참고용이에요. 실제 급여, 세금, 대출 이자와 다를 수 있어요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="4. 회원이 적은 기록">
        <ul>
          <li>회원이 적은 기록의 권리는 회원에게 있어요. 회사는 서비스를 제공하는 데 필요한 만큼만 저장하고 처리해요.</li>
          <li>개인정보를 어떻게 다루는지는 <Link href={PRIVACY_PATH}>개인정보처리방침</Link>에 적어 두었어요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="5. Pro 구독과 자동결제">
        <LegalItems items={[
          { name: "가격", body: `월간 ${priceLabel("month")}, 연간 ${priceLabel("year")}` },
          { name: "무료 체험", body: `처음 구독하면 ${TRIAL_DAYS}일 동안 무료예요. 카카오페이를 등록해야 시작하고, 체험이 끝나면 고른 주기의 금액이 자동으로 결제돼요. 체험 중에 해지하면 결제되지 않아요.` },
          { name: "정기 결제", body: "해지할 때까지 한 달 또는 1년마다 등록한 카카오페이로 결제돼요. 다음 결제일은 앱의 결제 설정에서 볼 수 있어요." },
          { name: "결제 실패", body: `하루에 한 번 다시 시도해요. ${MAX_CHARGE_FAILURES}번 연달아 실패하면 구독이 끝나고 무료 플랜으로 바뀌어요.` },
          { name: "가격 변경", body: "가격을 올릴 때는 미리 알리고 동의를 받아요. 동의하지 않으면 오른 금액으로 결제하지 않아요." },
        ]} />
      </LegalSection>
      <LegalSection title="6. 해지와 환불">
        <ul>
          <li>앱의 결제 설정에서 언제든 해지할 수 있어요. 해지해도 이미 결제한 기간이나 체험 기간이 끝날 때까지 Pro를 쓸 수 있어요. 결제가 밀린 상태에서 해지하면 바로 무료 플랜으로 바뀌어요.</li>
          <li>결제한 날부터 7일 안에 환불을 요청할 수 있어요. 결제 뒤 Pro를 쓰지 않았으면 전액, 썼으면 이용한 날만큼의 금액을 빼고 돌려드려요.</li>
          <li>7일이 지났거나 서비스 문제로 Pro를 쓰지 못했다면 전자상거래법 등 관련 법에 따라 환불해요.</li>
          <li>환불은 문의 메일({legalValue("email")})로 요청해 주세요. 요청을 확인한 날부터 3영업일 안에 결제 취소를 진행해요. 카카오페이나 카드사 사정에 따라 실제 반영은 더 걸릴 수 있어요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="7. 하면 안 되는 일">
        <ul>
          <li>다른 사람의 계정이나 정보를 몰래 쓰는 일</li>
          <li>서비스를 공격하거나 정상 운영을 방해하는 일</li>
          <li>법을 어기는 목적으로 쓰는 일</li>
        </ul>
        <p>이런 일이 확인되면 이유를 알리고 이용을 제한할 수 있어요. 급한 피해를 막아야 하면 먼저 제한하고 바로 알릴게요.</p>
      </LegalSection>
      <LegalSection title="8. 서비스 변경과 중단">
        <ul>
          <li>점검이나 장애로 잠시 멈출 수 있어요. 예정된 점검은 미리 알려요.</li>
          <li>서비스를 끝낼 때는 30일 전에 알리고, 남은 Pro 기간의 금액을 돌려드려요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="9. 탈퇴">
        <p>설정에서 언제든 탈퇴할 수 있어요. 탈퇴하면 기록이 지워지고 되돌릴 수 없어요. 구독도 끝나고 더 결제되지 않으니, 필요한 기록은 먼저 내보내 주세요.</p>
      </LegalSection>
      <LegalSection title="10. 책임">
        <ul>
          <li>회사의 고의나 과실로 회원에게 손해가 생기면 관련 법에 따라 책임을 져요.</li>
          <li>천재지변처럼 회사가 막을 수 없는 일이나 회원의 잘못으로 생긴 손해는 책임지지 않아요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="11. 약관 변경과 분쟁">
        <ul>
          <li>약관을 바꿀 때는 시행 7일 전에, 회원에게 불리한 내용이면 30일 전에 알려요. 동의하지 않으면 탈퇴할 수 있어요.</li>
          <li>이 약관은 대한민국 법을 따르고, 분쟁은 관련 법이 정한 법원에서 해결해요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="12. 운영자 정보">
        <LegalItems items={[
          { name: "상호 · 대표자", body: `${legalValue("company")} · ${legalValue("representative")}` },
          { name: "사업자등록번호", body: legalValue("businessNumber") },
          { name: "통신판매업 신고", body: legalValue("mailOrderNumber") },
          { name: "주소", body: legalValue("address") },
          { name: "연락처", body: `${legalValue("phone")} · ${legalValue("email")}` },
        ]} />
      </LegalSection>
    </LegalPage>
  );
}
