// 보고 있는 기간의 구글 일정.
import { createEventsHandler, googleDeps } from "@/lib/google-calendar/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 토큰 갱신, 캘린더 목록, 일정을 차례로 기다린다(각 8초).
export const maxDuration = 30;

export const GET = createEventsHandler(googleDeps);
