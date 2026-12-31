import { Icon } from "@/components/Icon";
import { Button, Marker } from "@/components/ui";
import { CheckList } from "./CheckList";
import { Faq } from "./Faq";
import { Features } from "./Features";
import { Gallery } from "./Gallery";
import { InteractiveDemo } from "./InteractiveDemo";
import { LandingFooter } from "./LandingFooter";
import { LandingNav } from "./LandingNav";
import { SIGNUP_HREF, SIGNUP_LABEL } from "./links";
import { Pricing } from "./Pricing";
import { HomePreview } from "./SamplePreview";
import s from "./LandingPage.module.css";

// 서버 컴포넌트다. 클라이언트 코드는 머리(LandingNav)와 체험(InteractiveDemo)에만 있다.
//
// 문구 원칙: 앱에 실제로 있는 기능만 적는다. 사용자 수·평점·후기 같은 수치와
// 아직 없는 기능(영수증 자동 인식, 캘린더 연동, 알림 등), 절약 비율이나 시작에
// 걸리는 시간 같은 근거 없는 약속은 쓰지 않는다. 예시 화면의 금액은 sample.ts 에만 둔다.

export function LandingPage() {
  return (
    <div className={s.root}>
      <LandingNav />
      <main className={s.main}>
        <Hero />
        <Features />
        <InteractiveDemo />
        <Gallery />
        <Pricing />
        <Faq />
        <CtaBand />
      </main>
      <LandingFooter />
    </div>
  );
}

function SignupContent() {
  return <>{SIGNUP_LABEL}<Icon name="arrow" size={16} /></>;
}

function Hero() {
  return (
    <section className={s.hero}>
      <div className={s.heroTop}>
        {/* 넓은 화면과 휴대폰은 줄을 나누는 자리만 다르다 */}
        <h1 className={s.heroTitle}>
          하루를, <br className={s.narrow} />종이에 <br className={s.wide} />적던 그대로. <br />
          <Marker>디지털로 옮겼어요</Marker>
        </h1>
        <div className={s.heroSide}>
          <p className={s.heroLead}>
            <span className={s.wide}>가계부 · 일정 · 메모 · 구독 관리까지. 끄적이던 그 자유로움은 그대로 두고, 한눈에 모아 보기와 검색만 살짝 보태드릴게요.</span>
            <span className={s.narrow}>가계부·일정·메모·구독을 한 곳에. 종이의 자유로움은 그대로, 모아 보기는 한 화면에서.</span>
          </p>
          <div className={s.buttons}>
            <Button href={SIGNUP_HREF} variant="primary" size="lg"><SignupContent /></Button>
            <Button href="#demo" size="lg"><Icon name="play" size={14} />라이브 데모 보기</Button>
          </div>
          <CheckList inline items={["신용카드 등록 불필요", "PC·휴대폰 어디서나"]} />
        </div>
      </div>
      <HomePreview />
    </section>
  );
}

function CtaBand() {
  return (
    <section id="cta" aria-labelledby="cta-title" className={s.cta}>
      <div className={s.ctaText}>
        <h2 id="cta-title" className={s.title}>오늘부터, <br />한 곳에서 정리해요.</h2>
        <p>신용카드도, 약속도 필요 없어요. 그냥 첫 줄을 적어보세요. 나머지는 Dayflow가 함께 정리할게요.</p>
      </div>
      <div className={s.ctaSide}>
        <div className={s.buttons}>
          <Button href={SIGNUP_HREF} size="lg"><SignupContent /></Button>
          <Button href="#demo" variant="ghost" size="lg" className={s.onInk}>데모 둘러보기</Button>
        </div>
        <CheckList inline items={["신용카드 불필요", "언제든 데이터 내보내기"]} />
      </div>
    </section>
  );
}
