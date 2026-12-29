import type { Metadata, Viewport } from "next";
import { Gaegu, JetBrains_Mono } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@/styles/styles.css";
import fonts from "./fonts.module.css";
// 페이지·라우트별 CSS 는 각자 page.tsx / *Client.tsx 에서 직접 임포트
// (Phase 4b 분할 — 글로벌 번들 축소 + 라우트 단위 leak 격리).
import { Providers } from "@/lib/providers";
import { appEnvTitlePrefix, isProductionAppEnv } from "@/lib/app-env";
import { AUTH_DARK_SCRIPT } from "@/lib/auth/dark-script";
import { documentTitle } from "@/lib/page-title";
import { getSiteUrl } from "@/lib/site-url";

// 웹폰트는 변수로 노출한다 → styles.css 의 --sans / --hand / --code 가 var(--font-*) 로 참조.
//
// 본문: Pretendard 가변 폰트 (docs/redesign-2026-12.md §3.2). 통파일은 2MB 라 pretendard
// 패키지의 글자 조각 92개(unicode-range)를 써서 화면에 나온 글자의 조각만 받는다.
// next/font/local 은 조각마다 unicode-range 를 줄 수 없어 패키지 CSS 를 직접 불러오고,
// --font-sans 는 fonts.module.css 에서 정한다.
//
// 손글씨: 로고와 랜딩에서만. 랜딩은 400 과 700 을 모두 쓴다.
// subsets 를 줘도 next/font 가 한글 조각 88개를 latin 으로 잘못 보고 모두 미리 받게 하므로
// preload 를 끈다. 화면에 나온 글자의 조각만 받는다.
const fontHand = Gaegu({
  weight: ["400", "700"],
  variable: "--font-hand",
  display: "swap",
  preload: false,
});
// 고정폭: CSS 에서는 --code 로만 노출 (코드 블록 등). 금액·숫자는 --sans + tabular-nums.
const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
  // 코드 블록 등 일부에서만 쓰므로 모든 페이지에서 미리 받지 않는다.
  preload: false,
});

// 개발 환경은 탭 제목 앞에 "[개발] " 을 붙인다. 하위 페이지 제목도 template 을 거치므로 여기서만 처리.
const titlePrefix = appEnvTitlePrefix();

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${titlePrefix}Dayflow — 하루를, 종이에 적던 그대로`,
    template: documentTitle("%s"),
  },
  // 개발 서버는 검색 결과에 나오지 않게 한다 (robots.ts·sitemap.ts 와 함께).
  ...(isProductionAppEnv() ? {} : { robots: { index: false, follow: false } }),
  description:
    "디지털로 옮긴 종이 책상. 가계부·달력·메모·체크리스트를 한 화면에서.",
  applicationName: "Dayflow",
  // app/manifest.ts 존재 시 Next 가 <link rel="manifest"> 를 자동 주입.
  // iOS 홈화면 추가 시 standalone 웹앱으로 동작. apple-touch-icon 은
  // app/apple-icon.tsx 가 자동 주입. statusBarStyle "default" — 밝은 종이
  // 테마라 불투명 상태바(검은 글자)가 안전 (black-translucent 는 흰 글자라
  // 밝은 헤더 위에서 안 보임).
  appleWebApp: {
    capable: true,
    title: "Dayflow",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Dayflow",
    description: "하루를, 종이에 적던 그대로.",
    type: "website",
    locale: "ko_KR",
    siteName: "Dayflow",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dayflow",
    description: "하루를, 종이에 적던 그대로.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // styles.css 의 --paper (라이트). 다크는 사용자 토글(body.dark)이라 media 분기 안 함.
  themeColor: "#f6f3ec",
  // 노치/홈 인디케이터 영역까지 화면을 확장 → CSS env(safe-area-inset-*) 가
  // 실제 인셋값을 반환하게 한다 (모바일 셸이 이 값으로 여백 계산).
  viewportFit: "cover",
  // iOS 가상 키보드가 뜰 때 뷰포트(=100dvh) 를 실제로 줄여 바텀 시트/입력이
  // 키보드에 가리지 않게 한다.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ko"
      className={`${fonts.sans} ${fontHand.variable} ${fontMono.variable}`}
    >
      {/* 아래 스크립트가 hydration 전에 body.dark 를 붙일 수 있다. */}
      <body suppressHydrationWarning>
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: AUTH_DARK_SCRIPT }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
