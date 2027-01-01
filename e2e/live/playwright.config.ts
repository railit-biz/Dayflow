// 로그인·저장·결제까지 이어지는 흐름. 데모 저장소 대신 가짜 Supabase·토스·포트원 서버(support/)에 붙은 운영 빌드로 돈다.
//
//   pnpm exec playwright test --config e2e/live/playwright.config.ts
//
// 비밀값이 필요 없고 바깥으로 요청하지 않는다. .next 를 가짜 주소로 다시 빌드하므로 배포나 pnpm start 에 쓰지 않는다.
import path from "node:path";
import { defineConfig } from "playwright/test";
import { APP_ENV, APP_URL, BACKEND_URL, PORTONE_APP_ENV, PORTONE_APP_URL } from "./support/env";

const root = path.resolve(__dirname, "../..");
const next = "node_modules/next/dist/bin/next";
const start = (url: string) =>
  `node --import ./e2e/live/support/block-network.mjs ${next} start --hostname localhost --port ${new URL(url).port}`;

export default defineConfig({
  testDir: __dirname,
  outputDir: path.join(root, "test-results/live"),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // 가짜 서버가 "모르는 요청"을 테스트별로 나눠 확인하므로 한 번에 하나씩 돌린다.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: APP_URL,
    browserName: "chromium",
    timezoneId: "Asia/Seoul",
    locale: "ko-KR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "pc",
      testIgnore: "**/*.mobile.spec.ts",
      use: { viewport: { width: 1440, height: 960 } },
    },
    {
      name: "mobile",
      testIgnore: "**/*.pc.spec.ts",
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: [
    {
      name: "backend",
      command: "node --import tsx e2e/live/support/server.ts",
      cwd: root,
      url: `${BACKEND_URL}/__test/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      name: "app",
      command: `node ${next} build && ${start(APP_URL)}`,
      cwd: root,
      env: APP_ENV,
      url: `${APP_URL}/login`,
      reuseExistingServer: false,
      timeout: 300_000,
    },
    {
      // Playwright 는 앞 서버가 준비된 뒤 다음 서버를 띄우므로 위에서 만든 빌드를 그대로 쓴다.
      name: "app-portone",
      command: start(PORTONE_APP_URL),
      cwd: root,
      env: PORTONE_APP_ENV,
      url: `${PORTONE_APP_URL}/login`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
