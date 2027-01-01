// 구글 동의 화면에서 돌아오는 주소. 구글 콘솔의 승인된 리디렉션 URI 에 등록한다.
import { createCallbackHandler, googleDeps } from "@/lib/google-calendar/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = createCallbackHandler(googleDeps);
