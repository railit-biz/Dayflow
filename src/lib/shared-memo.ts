import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { isShareToken } from "./memo-share";

export interface SharedMemo {
  title: string;
  body: string;
  updatedAt: string;
}

/** 공유 주소로 메모 하나를 읽는다. 방문자의 로그인 여부와 무관하게 공개 키로만 묻는다. 없으면 null, 조회 실패는 던진다. */
export async function loadSharedMemo(token: string): Promise<SharedMemo | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !isShareToken(token)) return null;
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc("get_shared_note", { p_token: token });
  if (error) throw new Error(`shared memo: ${error.code}`);
  const row = data[0];
  return row ? { title: row.title ?? "", body: row.body ?? "", updatedAt: row.updated_at } : null;
}
