// 사이트 절대 URL — sitemap/robots/metadataBase(OG·canonical) 공통. 서버 전용으로 쓴다.
// 우선순위: NEXT_PUBLIC_SITE_URL > 프로덕션 배포면 (운영) 정식 도메인 / (개발) 프로젝트 프로덕션 도메인
//           > Vercel 배포 URL > (운영) 정식 도메인 / (개발) 로컬 dev 서버.
//
// 프로덕션에서 VERCEL_URL 을 쓰면 배포마다 바뀌는 *.vercel.app 주소가 canonical·OG·sitemap 에
// 박히므로, 프로덕션 배포(VERCEL_ENV=production)는 정식 도메인으로 고정한다.
// 단 개발 서버도 VERCEL_ENV 가 production 이라, 이 고정은 앱 환경이 운영일 때만 적용한다.
// 개발 서버의 프로덕션 배포는 Vercel 이 알려 주는 프로젝트 프로덕션 도메인(dev.dayflow.cloud)을 쓴다.
// 배포별 *.vercel.app 주소는 Vercel 로그인 보호에 걸리고 사용자의 로그인 쿠키도 없다.
// 개발 환경은 어떤 경우에도 운영 도메인을 가리키지 않는다.
import { isProductionAppEnv } from "./app-env";

export const PRODUCTION_SITE_URL = "https://www.dayflow.cloud";
/** 개발 환경에서 배포 URL 도 없을 때(로컬 pnpm dev) 쓰는 주소. 구글 로그인 리다이렉트 때문에 3000 고정. */
export const LOCAL_SITE_URL = "http://localhost:3000";

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const production = isProductionAppEnv();
  if (process.env.VERCEL_ENV === "production") {
    if (production) return PRODUCTION_SITE_URL;
    const projectDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    if (projectDomain) return `https://${projectDomain}`;
  }
  const vercel = process.env.NEXT_PUBLIC_VERCEL_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return production ? PRODUCTION_SITE_URL : LOCAL_SITE_URL;
}
