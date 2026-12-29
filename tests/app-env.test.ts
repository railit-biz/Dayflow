import assert from "node:assert/strict";
import test from "node:test";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import {
  appEnvTitlePrefix,
  explicitAppEnv,
  getAppEnv,
  isProductionAppEnv,
} from "@/lib/app-env";
import { getSiteUrl, LOCAL_SITE_URL, PRODUCTION_SITE_URL } from "@/lib/site-url";

const ENV_KEYS = [
  "NEXT_PUBLIC_APP_ENV",
  "NODE_ENV",
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_ENV",
  "NEXT_PUBLIC_VERCEL_URL",
  "VERCEL_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;
type EnvValues = Partial<Record<(typeof ENV_KEYS)[number], string>>;

// NODE_ENV 는 타입상 readonly 라 인덱스 접근으로 바꾼다.
const env = process.env as Record<string, string | undefined>;
const original: EnvValues = Object.fromEntries(ENV_KEYS.map((key) => [key, env[key]]));

/** 관련 env 를 모두 비운 뒤 주어진 값만 채운다. 케이스마다 깨끗한 상태에서 시작하게. */
function setEnv(values: EnvValues) {
  for (const key of ENV_KEYS) {
    const value = values[key];
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
}

test.afterEach(() => setEnv(original));

test("NEXT_PUBLIC_APP_ENV 가 있으면 production 만 운영이고, 비었으면 NODE_ENV 로 정한다", () => {
  const cases: [EnvValues, "production" | "development"][] = [
    [{}, "production"],
    [{ NODE_ENV: "production" }, "production"],
    [{ NODE_ENV: "test" }, "production"],
    [{ NODE_ENV: "development" }, "development"],
    [{ NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production" }, "development"],
    [{ NEXT_PUBLIC_APP_ENV: "production", NODE_ENV: "development" }, "production"],
    [{ NEXT_PUBLIC_APP_ENV: "", NODE_ENV: "production" }, "production"],
    [{ NEXT_PUBLIC_APP_ENV: "dev", NODE_ENV: "production" }, "development"],
    [{ NEXT_PUBLIC_APP_ENV: " Development ", NODE_ENV: "production" }, "development"],
    [{ NEXT_PUBLIC_APP_ENV: "PRODUCTION", NODE_ENV: "development" }, "production"],
    [{ NEXT_PUBLIC_APP_ENV: "   ", NODE_ENV: "production" }, "production"],
    [{ NEXT_PUBLIC_APP_ENV: "staging", NODE_ENV: "development" }, "development"],
  ];
  for (const [values, expected] of cases) {
    setEnv(values);
    assert.equal(getAppEnv(), expected, JSON.stringify(values));
    assert.equal(isProductionAppEnv(), expected === "production", JSON.stringify(values));
  }

  setEnv({ NEXT_PUBLIC_APP_ENV: "", NODE_ENV: "development" });
  assert.equal(explicitAppEnv(), undefined);
  setEnv({ NEXT_PUBLIC_APP_ENV: "dev", NODE_ENV: "production" });
  assert.equal(explicitAppEnv(), "development");
  setEnv({ NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production" });
  assert.equal(explicitAppEnv(), "development");
});

test("개발 환경만 탭 제목 앞에 [개발] 표시를 붙인다", () => {
  setEnv({ NODE_ENV: "production" });
  assert.equal(appEnvTitlePrefix(), "");
  setEnv({ NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production" });
  assert.equal(appEnvTitlePrefix(), "[개발] ");
});

test("운영은 NEXT_PUBLIC_APP_ENV 를 비워도 지금과 같은 사이트 주소를 쓴다", () => {
  const cases: [EnvValues, string][] = [
    // 운영 프로덕션 배포는 배포마다 바뀌는 *.vercel.app 대신 정식 도메인.
    [{ NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-abc.vercel.app" }, PRODUCTION_SITE_URL],
    [{ NODE_ENV: "production", VERCEL_ENV: "preview", VERCEL_URL: "dayflow-abc.vercel.app" }, "https://dayflow-abc.vercel.app"],
    [
      { NODE_ENV: "production", VERCEL_ENV: "preview", NEXT_PUBLIC_VERCEL_URL: "public.vercel.app", VERCEL_URL: "server.vercel.app" },
      "https://public.vercel.app",
    ],
    [{ NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://example.test/" }, "https://example.test"],
    [{ NODE_ENV: "production" }, PRODUCTION_SITE_URL],
    [{ NEXT_PUBLIC_APP_ENV: "production", NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-abc.vercel.app" }, PRODUCTION_SITE_URL],
  ];
  for (const [values, expected] of cases) {
    setEnv(values);
    assert.equal(getSiteUrl(), expected, JSON.stringify(values));
  }
});

test("개발 서버는 VERCEL_ENV 가 production 이어도 운영 도메인을 가리키지 않는다", () => {
  const dev = { NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production", VERCEL_ENV: "production" };
  const cases: [EnvValues, string][] = [
    [{ ...dev, NEXT_PUBLIC_SITE_URL: "https://dev.dayflow.cloud" }, "https://dev.dayflow.cloud"],
    // 개발 프로젝트의 프로덕션 배포는 배포별 주소 대신 프로젝트 프로덕션 도메인.
    [{ ...dev, VERCEL_URL: "dayflow-dev-abc.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "dev.dayflow.cloud" }, "https://dev.dayflow.cloud"],
    [{ ...dev, VERCEL_URL: "dayflow-dev-abc.vercel.app" }, "https://dayflow-dev-abc.vercel.app"],
    [{ ...dev, VERCEL_ENV: "preview", VERCEL_URL: "dayflow-dev-pr.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "dev.dayflow.cloud" }, "https://dayflow-dev-pr.vercel.app"],
    [{ ...dev, VERCEL_ENV: "preview", VERCEL_URL: "dayflow-dev-pr.vercel.app" }, "https://dayflow-dev-pr.vercel.app"],
    [dev, LOCAL_SITE_URL],
    // 로컬 pnpm dev (NEXT_PUBLIC_APP_ENV 없이 NODE_ENV=development).
    [{ NODE_ENV: "development" }, LOCAL_SITE_URL],
  ];
  for (const [values, expected] of cases) {
    setEnv(values);
    const url = getSiteUrl();
    assert.equal(url, expected, JSON.stringify(values));
    assert.notEqual(url, PRODUCTION_SITE_URL, JSON.stringify(values));
  }
});

test("운영 robots 는 공개 화면만 열고 sitemap·host 를 알린다", () => {
  setEnv({ NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-abc.vercel.app" });
  assert.deepEqual(robots(), {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard/", "/api/", "/auth/", "/reset-password"],
      },
    ],
    sitemap: `${PRODUCTION_SITE_URL}/sitemap.xml`,
    host: PRODUCTION_SITE_URL,
  });
});

test("개발 robots 는 모든 경로를 막고 sitemap·host 를 알리지 않는다", () => {
  for (const values of [
    { NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-dev-abc.vercel.app" },
    { NODE_ENV: "development" },
  ]) {
    setEnv(values);
    assert.deepEqual(robots(), { rules: [{ userAgent: "*", disallow: "/" }] }, JSON.stringify(values));
  }
});

test("sitemap 은 운영에서만 정식 도메인 주소를 내고, 개발에서는 비어 있다", () => {
  setEnv({ NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-abc.vercel.app" });
  const urls = sitemap().map((entry) => entry.url);
  assert.ok(urls.includes(`${PRODUCTION_SITE_URL}/`));
  assert.ok(urls.every((url) => url.startsWith(`${PRODUCTION_SITE_URL}/`)), urls.join(", "));

  setEnv({ NEXT_PUBLIC_APP_ENV: "development", NODE_ENV: "production", VERCEL_ENV: "production", VERCEL_URL: "dayflow-dev-abc.vercel.app" });
  assert.deepEqual(sitemap(), []);
  setEnv({ NODE_ENV: "development" });
  assert.deepEqual(sitemap(), []);
});
