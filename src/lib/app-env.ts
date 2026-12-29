// 앱 실행 환경 — 운영(www.dayflow.cloud)과 개발 서버(dev.dayflow.cloud)를 구분한다. 클라·서버 공용.
//
// 개발 서버는 별도 Vercel 프로젝트에서 develop 을 production 브랜치로 배포하므로 VERCEL_ENV 도
// "production" 이다. VERCEL_ENV 로는 운영과 구분할 수 없어 명시 변수 NEXT_PUBLIC_APP_ENV 로 정한다.
// 우선순위: NEXT_PUBLIC_APP_ENV > 로컬 next dev(NODE_ENV=development)면 development > production.
// 운영 배포는 값을 비워 둬도 지금처럼 production 으로 동작한다.
// 값이 있는데 production 이 아니면(dev, Development, 오타 등) development 로 본다. 개발 서버에 오타를 내도
// 검색 노출이나 운영 태그로 새지 않게, 애매하면 운영이 아닌 쪽으로 정한다.
//
// process.env 는 호출 시점에 읽는다(테스트에서 케이스마다 바꿀 수 있게). 클라 번들에서는
// Next 가 process.env.NEXT_PUBLIC_* 를 빌드 시 값으로 치환하므로 그대로 동작한다.

export type AppEnv = "production" | "development";

/** NEXT_PUBLIC_APP_ENV 가 비었으면 undefined, production 이면 production, 그 밖의 값은 development. */
export function explicitAppEnv(): AppEnv | undefined {
  const value = process.env.NEXT_PUBLIC_APP_ENV?.trim().toLowerCase();
  if (!value) return undefined;
  return value === "production" ? "production" : "development";
}

export function getAppEnv(): AppEnv {
  return explicitAppEnv() ?? (process.env.NODE_ENV === "development" ? "development" : "production");
}

export function isProductionAppEnv(): boolean {
  return getAppEnv() === "production";
}

/** 브라우저 탭에서 운영과 구분되도록 개발 환경의 문서 제목 앞에 붙이는 표시. */
export function appEnvTitlePrefix(): string {
  return isProductionAppEnv() ? "" : "[개발] ";
}
