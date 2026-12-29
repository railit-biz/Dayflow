import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { saveFailure, SaveLimitError, toSaveError } from "@/data/source/save-error";
import { createSupabaseSource } from "@/data/source/supabase";

const violation = (table: string, constraint: string) => ({
  code: "23514",
  details: "Failing row contains (...).",
  hint: null,
  message: `new row for relation "${table}" violates check constraint "${constraint}"`,
});

async function sourceFailingWith(error: object) {
  const client = createClient<Database>("https://dayflow-test.invalid", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (_input, options) => options?.method === "POST"
        ? Response.json(error, { status: 400 }) : Response.json([]),
    },
  });
  return createSupabaseSource(client, "user-a", () => {});
}

test("크기 제한에 걸린 저장은 어느 칸을 줄여야 하는지 알려 준다", async () => {
  const memo = await sourceFailingWith(violation("notes", "notes_body_size"));
  await assert.rejects(memo.memos.upsert({ title: "제목", body: "본문" }), (error) => {
    assert.ok(error instanceof SaveLimitError);
    assert.equal(error.message, "글이 너무 길어 저장하지 못했어요. 메모 본문의 글자 수를 줄여 주세요.");
    return true;
  });
  assert.equal(memo.memos.store.getSnapshot().length, 0);

  const txn = await sourceFailingWith(violation("transactions", "transactions_memo_size"));
  const row = { id: "00000000-0000-4000-8000-000000000001", date: "2026-01-01", label: "점심", amount: -1, type: "out" as const };
  await assert.rejects(txn.transactions.upsert(row), { name: "SaveLimitError", message: /거래 메모/ });
  await assert.rejects(txn.transactions.importMany([row]), { name: "SaveLimitError", message: /거래 메모/ });

  const category = await sourceFailingWith(violation("categories", "categories_name_size"));
  await assert.rejects(category.subscriptions.upsert({ name: "구독", cat: "긴 분류" }), { name: "SaveLimitError", message: /분류 이름/ });
});

test("이름을 모르는 칸도 이유를 알리고, 다른 저장 오류는 바꾸지 않는다", () => {
  assert.match(String(toSaveError(violation("accounts", "accounts_name_size"))), /글자 수를 줄여 주세요/);
  for (const error of [
    violation("sticky_notes", "sticky_notes_color_check"),
    { code: "23514", message: "스티커는 최대 3장까지 붙일 수 있어요." },
    { code: "42501", message: 'violates "notes_body_size"' },
    { message: "TypeError: Failed to fetch" },
  ]) assert.equal(toSaveError(error), error);
});

test("칸 이름표는 마이그레이션의 제약과 짝이 맞는다", () => {
  const sql = readFileSync("supabase/migrations/0024_text_size_limits.sql", "utf8");
  const columns = [...sql.matchAll(/\('(\w+)', '(\w+)', \d+\)/g)].map(([, table, column]) => `${table}_${column}`);
  const labels = [...readFileSync("src/data/source/save-error.ts", "utf8").matchAll(/^ {2}(\w+): "/gm)].map(([, name]) => name);
  assert.ok(labels.length > 10);
  for (const name of labels) assert.ok(columns.includes(name) || sql.includes(`${name}_size`), name);
});

test("화면에는 크기 제한 이유만 그대로 보여 주고 다른 오류는 기존 문구를 쓴다", () => {
  const limit = toSaveError(violation("notes", "notes_body_size"));
  assert.match(saveFailure(limit, "기본 문구"), /메모 본문의 글자 수/);
  for (const error of [new Error("offline"), { message: "TypeError: Failed to fetch" }, undefined]) {
    assert.equal(saveFailure(error, "기본 문구"), "기본 문구");
  }
});
