import assert from "node:assert/strict";
import test from "node:test";
import { LEGAL_INFO, LEGAL_LABEL, missingLegalInfo } from "@/lib/legal";

test("비어 있거나 공백뿐인 운영자 정보는 빠진 항목으로 알린다", () => {
  const full = Object.fromEntries(Object.keys(LEGAL_LABEL).map((key) => [key, "값"])) as unknown as typeof LEGAL_INFO;
  assert.deepEqual(missingLegalInfo(full), []);
  assert.deepEqual(missingLegalInfo({ ...full, email: " ", effectiveDate: null }), ["문의 메일", "시행일"]);
});
