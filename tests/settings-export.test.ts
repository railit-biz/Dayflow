import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/source/db.types";
import { buildFullExportJson, buildTransactionsCsv, loadLedgerSettings } from "@/lib/exportData";
import type { Txn } from "@/types";

const txn: Txn = {
  id: "1",
  date: "2026-12-15",
  type: "out",
  label: "점심",
  amount: -7500,
};

test("CSV는 한글 BOM, 쉼표, 따옴표와 줄바꿈을 보존한다", () => {
  const csv = buildTransactionsCsv([{
    ...txn,
    label: '가게, "한식"',
    note: "첫 줄\r둘째 줄",
  }]);
  const [header, row] = csv.split("\r\n");
  assert.equal(header, "\uFEFF날짜,시간,구분,내용,카테고리,결제수단,금액,메모,거래 상대");
  assert.equal(row, '2026-12-15,,지출,"가게, ""한식""",,,-7500,"첫 줄\r둘째 줄",');
});

test("CSV에서 텍스트는 수식으로 실행되지 않고 거래 금액은 숫자 형식으로 남는다", () => {
  const csv = buildTransactionsCsv([{
    ...txn,
    label: "  =1+1",
    cat: "+2",
    pay: "-3",
    memo: "@SUM(1)",
  }]);
  assert.equal(csv.split("\r\n")[1], "2026-12-15,,지출,'  =1+1,'+2,'-3,-7500,'@SUM(1),");
});

test("JSON 내보내기는 원본 기록과 버전 정보를 포함한다", () => {
  const json = JSON.parse(buildFullExportJson({ transactions: [txn], events: [] }));
  assert.equal(json.version, 1);
  assert.ok(Number.isFinite(Date.parse(json.exportedAt)));
  assert.deepEqual(json.data, { transactions: [txn], events: [] });
});

test("월별 거래 CSV는 기존 열 순서를 유지하고 메모와 수식 문자를 보존한다", () => {
  const csv = buildTransactionsCsv([{ ...txn, label: "=1+1", memo: "@기록", cat: "식비" }], "monthly");
  assert.equal(csv, "\uFEFF날짜,시간,내역,메모,분류,결제수단,유형,금액,거래 상대\r\n2026-12-15,,'=1+1,'@기록,식비,,지출,-7500,");
});

test("설정과 월별 거래 CSV 모두 거래 상대를 안전하게 내보낸다", () => {
  const item = { ...txn, counterparty: '@가게, "지점"' };
  for (const layout of ["settings", "monthly"] as const) {
    const [header, row] = buildTransactionsCsv([item], layout).split("\r\n");
    assert.ok(header.endsWith(",거래 상대"));
    assert.ok(row.endsWith(`,"'@가게, ""지점"""`));
  }
});

/** 요청한 범위보다 적게(cap) 돌려주는 PostgREST 를 흉내 낸다. */
function fakeClient(tables: Record<string, { id: string }[]>, cap: number, requests: URL[] = []) {
  return createClient<Database>("https://dayflow-test.invalid", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input) => {
        const url = new URL(input instanceof Request ? input.url : input);
        requests.push(url);
        const rows = tables[url.pathname.split("/").pop()!];
        if (!rows) return Response.json({ message: "unavailable" }, { status: 400 });
        const from = Number(url.searchParams.get("offset") ?? 0);
        const page = rows.slice(from, from + cap);
        return Response.json(page, {
          headers: { "Content-Range": `${page.length ? `${from}-${from + page.length - 1}` : "*"}/${rows.length}` },
        });
      },
    },
  });
}

const manyRows = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => ({ id: `${prefix}-${i}` }));

test("거래 규칙·자동 분류·저축 목표는 서버가 나눠 줘도 끝까지 읽고 내부 필드는 뺀다", async () => {
  const requests: URL[] = [];
  const tables = {
    ledger_rules: manyRows("rule", 501),
    category_rules: manyRows("category", 250),
    savings_goals: [] as { id: string }[],
  };
  const data = await loadLedgerSettings(fakeClient(tables, 100, requests), "user-a");
  assert.deepEqual(data, {
    ledgerRules: tables.ledger_rules,
    categoryRules: tables.category_rules,
    savingsGoals: [],
  });
  for (const url of requests) {
    assert.equal(url.searchParams.get("user_id"), "eq.user-a");
    assert.doesNotMatch(url.searchParams.get("select")!, /\*|user_id/);
  }
});

test("내보낼 목록을 하나라도 읽지 못하면 일부만 돌려주지 않고 실패한다", async () => {
  const tables: Record<string, { id: string }[]> = { ledger_rules: [], category_rules: [], savings_goals: [] };
  for (const missing of Object.keys(tables)) {
    const { [missing]: _, ...rest } = tables;
    await assert.rejects(loadLedgerSettings(fakeClient(rest, 100), "user-a"), { message: "unavailable" });
  }
});
