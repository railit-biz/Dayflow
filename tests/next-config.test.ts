import assert from "node:assert/strict";
import test from "node:test";
import type { NextConfig } from "next";
import nextConfig from "../next.config";

test("모든 경로에 보안 헤더를 붙이고 결제·로그인은 막지 않는다", async () => {
  const [rule, ...rest] = (await (nextConfig as NextConfig).headers?.()) ?? [];
  assert.equal(rest.length, 0);
  assert.equal(rule.source, "/:path*");
  const headers = new Map(rule.headers.map(({ key, value }) => [key, value]));
  assert.equal(headers.get("X-Frame-Options"), "DENY");
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  // 스크립트·연결·프레임을 제한하면 카카오페이 결제창과 Supabase 가 막힌다.
  assert.equal(headers.get("Content-Security-Policy"), "frame-ancestors 'none'");
  assert.doesNotMatch(headers.get("Permissions-Policy") ?? "", /payment|clipboard|publickey/);
});
