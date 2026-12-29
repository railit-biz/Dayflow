// ============================================================
// delete-account — 회원 탈퇴 Edge Function (Deno)
// ============================================================
//
// 호출자의 JWT 로 신원을 확인한 뒤, service_role 키로 auth.users 에서
// 본인 계정을 삭제한다. profiles 및 도메인 테이블(transactions/notes/...)은
// 모두 `... references auth.users(id) on delete cascade` 라 함께 정리된다.
//
// 비밀번호가 있는 사용자는 호출 직전에 비밀번호 재인증(reauthenticate)을 마쳐야 한다.
// 함수는 토큰의 최근 비밀번호 로그인 시각으로 이를 확인한다(recent-auth.ts).
// Google 전용 사용자는 비밀번호가 없고 화면에 다시 로그인하는 단계도 없어, 유효한 토큰만 확인한다.
//
// 배포: supabase/functions/delete-account/README.md 참고 (수동 deploy).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.110.0";
import { hasRecentPasswordLogin, needsPasswordCheck } from "./recent-auth.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "missing authorization" }, 401);
    }
    const token = authHeader.slice("Bearer ".length);

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) {
      return json({ error: "server not configured" }, 500);
    }

    // 1) 호출자 토큰으로 본인 신원 확인
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "invalid token" }, 401);

    // 2) 비밀번호가 있는 사용자는 방금 다시 확인했는지 본다
    if (needsPasswordCheck(user.identities) && !hasRecentPasswordLogin(token)) {
      return json({ error: "reauthentication required" }, 401);
    }

    // 3) service_role 로 계정 삭제 → FK cascade 로 전체 데이터 정리
    const admin = createClient(url, serviceKey);
    const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
    if (delErr) {
      // 원인은 함수 로그에만 남기고 응답에는 고정 문구를 쓴다.
      console.error("deleteUser failed", delErr.status, delErr.code, delErr.message);
      return json({ error: "delete failed" }, 500);
    }

    return json({ ok: true }, 200);
  } catch (e) {
    console.error("delete-account failed", e);
    return json({ error: "delete failed" }, 500);
  }
});
