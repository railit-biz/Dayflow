import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { importSummary, reviewStatement } from "@/lib/transaction-import";
import { categoryKey } from "@/lib/ledger-automation";
import { ImportPaste, ImportPasteActions } from "@/screens/txns/ImportPaste";
import { ImportPreview } from "@/screens/txns/ImportPreview";
import { ImportPreviewActions } from "@/screens/txns/ImportPreviewActions";
import { ImportResult, ImportResultActions } from "@/screens/txns/ImportResult";
import { monthGroups, rememberable, reviewGroups, reviewNote, rowDate } from "@/screens/txns/importPreviewRows";

const noop = () => {};
const statement = [
  "거래일시|적요|기재내용|찾으신금액|맡기신금액",
  "2026.12.22 09:12|체크카드|GS25 역삼점|3,200|0",
  "2026.12.21 20:05|모바일|박지수|30,000|0",
  "2026.12.20 11:20|모바일|김민수|0|24,000",
  "2026.12.19 18:02|ATM|현금인출|50,000|0",
  "2026.12.18 09:00|자동이체|SKT통신요금|55,000|0",
  "2026.12.22 08:48|체크카드|메가커피|2,000|0",
  "2025.11.30 08:52|체크카드|메가커피|2,000|0",
  "2025.11.31 08:52|체크카드|없는 날짜|2,000|0",
].join("\n");
const saved = [{ id: 1, date: "2026-12-22", time: "09:12", label: "편의점", amount: -3200, type: "out" as const, cat: "식비" }];

const preview = (text: string, existing: Parameters<typeof reviewStatement>[1] = [], change: (review: ReturnType<typeof reviewStatement>) => void = noop) => {
  const review = reviewStatement(text, existing);
  change(review);
  return render(h(ImportPreview, { review, changeRows: noop, busy: false, year: 2026, learned: new Map(), onRemember: async () => true }));
};

test("미리보기는 확인할 거래와 그대로 가져올 거래를 나누고 종류를 묶음 머리에 적는다", () => {
  const view = preview(statement, saved);
  assert.equal(view.all("region").length, 2);
  assert.equal(view.get("region", /^확인이 필요해요/).name, "확인이 필요해요 5");
  assert.equal(view.get("region", /^그대로 가져와요/).name, "그대로 가져와요 2");
  assert.deepEqual(["중복 의심 1건", "이체 2건", "자동이체 1건", "현금 1건"].map((name) => view.get("list", name).name),
    ["중복 의심 1건", "이체 2건", "자동이체 1건", "현금 1건"]);
  view.get("button", "이체 2건 모두 포함");
  assert.equal(view.all("button", /모두 포함/).length, 1);
  assert.match(view.text, /읽지 못한 1행이 있어요/);
  assert.match(view.text, /이미 저장된 거래\s*12\.22 화 09:12 · 편의점/);
  assert.match(view.text, /박지수에게 보냄/);
});

test("포함한 이체만 고칠 칸이 나오고 제외한 행에는 없다", () => {
  const view = preview(statement, [], ({ rows }) => { rows[1].selected = true; });
  assert.deepEqual(["3행 용도", "3행 받는 분", "3행 분류", "6행 거래명"].map((name) => view.field(name).attrs.value ?? "select"), ["이체", "박지수", "select", "SKT통신요금"]);
  assert.equal(view.all("textbox", /^4행/).length, 0);
  assert.equal(view.all("group", /행 포함 여부$/).length, 4);
});

test("여러 달이면 첫 달만 펼치고 같은 날의 날짜도 읽히게 남긴다", () => {
  const view = preview(statement);
  assert.equal(view.get("button", /^12월/).attrs["aria-expanded"], "true");
  assert.equal(view.get("button", /^2025년 11월/).attrs["aria-expanded"], "false");
  assert.equal(view.get("list", "12월 거래").text.match(/12\.22 화/g)?.length, 2);
  view.get("checkbox", "12월 전체 선택");
  view.get("checkbox", "2025년 11월 전체 선택");
  view.get("button", "GS25 역삼점, 거래명 고치기");
  assert.equal(view.all("checkbox", "8행 선택").length, 0);
});

test("거래명이 빈 행은 접힌 달도 펼쳐 바로 채우게 한다", () => {
  const view = preview(statement, [], ({ rows }) => { rows[6].txn.label = " "; });
  assert.equal(view.get("button", /^2025년 11월/).attrs["aria-expanded"], "true");
  assert.equal(view.field("8행 거래명").attrs["aria-invalid"], "true");
});

test("읽은 거래가 없거나 모두 저장된 거래면 이유를 알린다", () => {
  assert.match(preview(statement, [], (review) => { review.rows = []; }).text, /등록할 거래가 없어요/);
  const one = statement.split("\n").slice(0, 2).join("\n");
  const again = preview(one, saved);
  assert.match(again.get("status").text, /1건 모두 이미 저장된 거래와 겹쳐요/);
  assert.equal(again.all("region").length, 1);
});

test("행을 묶고 접어도 순서와 포함 여부는 그대로다", () => {
  const { rows } = reviewStatement(statement, []);
  const [december, november] = monthGroups(rows.filter((row) => !row.transfer), 2026);
  assert.deepEqual([december.label, december.rows.map((row) => row.line), december.expense, november.label], ["12월", [2, 7], 5200, "2025년 11월"]);
  const transfers = Array.from({ length: 9 }, (_, i) => ({ ...rows[1], line: i + 2, selected: i === 8 }));
  const [folded] = reviewGroups(transfers, new Set());
  assert.deepEqual([folded.all.length, folded.shown.length, folded.hiddenIncluded], [9, 5, 1]);
  assert.equal(reviewGroups(transfers, new Set(["transfer"] as const))[0].shown.length, 9);
  assert.equal(reviewGroups(transfers.slice(0, 7), new Set())[0].shown.length, 7);
  assert.equal(rowDate("2025-12-22"), "12.22 월");
  assert.equal(rowDate("2025-12-22", 2026), "2025.12.22 월");
  assert.match(reviewNote(rows[4]) ?? "", /요금 자동이체/);
});

test("분류를 직접 고른 포함 행에만 다음에도 쓸지 묻는다", () => {
  const [row] = reviewStatement(statement, []).rows;
  assert.equal(rememberable(row, new Map()), null);
  const picked = { ...row, categoryPicked: true, txn: { ...row.txn, cat: "쇼핑" } };
  assert.deepEqual(rememberable(picked, new Map()), { kind: "out", party: "gs25 역삼점", category: "쇼핑", saved: false });
  assert.equal(rememberable(picked, new Map([[categoryKey("out", "GS25 역삼점"), "쇼핑"]]))?.saved, true);
  assert.equal(rememberable({ ...picked, selected: false }, new Map()), null);
});

test("미리보기 바닥은 빈 거래명, 저장 중, 나가기 확인을 구분한다", () => {
  const summary = importSummary(reviewStatement(statement, []).rows);
  const actions = (over: Partial<Parameters<typeof ImportPreviewActions>[0]> = {}) => render(h(ImportPreviewActions, {
    summary, busy: false, leaving: null, onStay: noop, onLeave: noop, onBack: noop, onSave: noop, onShowInvalid: noop, ...over,
  }));
  assert.equal(actions().get("button", "4건 가져오기").attrs.disabled, undefined);
  assert.match(actions().text, /지출 −₩62,200/);
  const blocked = actions({ summary: { ...summary, invalid: true, invalidCount: 1 } });
  blocked.get("button", "거래명이 빈 1건을 채워 주세요");
  assert.notEqual(blocked.get("button", "4건 가져오기").attrs.disabled, undefined);
  assert.notEqual(actions({ busy: true }).get("button", "저장 중…").attrs.disabled, undefined);
  const leaving = actions({ leaving: "close" });
  assert.equal(leaving.get("alert").text, "고친 내용이 사라져요. 창을 닫을까요?");
  assert.deepEqual(leaving.all("button").map((button) => button.name), ["계속 고치기", "닫기"]);
  assert.match(actions({ leaving: "back" }).get("alert").text, /다시 붙여넣을까요/);
});

test("붙여넣기 단계는 빈 입력과 읽는 중에 분석을 막는다", () => {
  const paste = render(h(ImportPaste, { text: "", busy: false, onText: noop, onFiles: noop }));
  assert.match(paste.description(paste.field("거래내역 붙여넣기")), /열 제목을 포함해/);
  assert.match(paste.get("button", /파일 선택/).text, /최대 1MB · 500건/);
  const actions = (busy: boolean, empty: boolean) => render(h(ImportPasteActions, { busy, empty, onCancel: noop, onAnalyze: noop })).all("button")[1];
  assert.notEqual(actions(false, true).attrs.disabled, undefined);
  assert.equal(actions(false, false).attrs.disabled, undefined);
  assert.equal(actions(true, false).name, "읽는 중…");
});

test("결과는 되돌리기 전, 확인, 되돌린 뒤를 구분한다", () => {
  const result = (count: number, confirmUndo: boolean, busy = false) => render(h("div", null,
    h(ImportResult, { count, confirmUndo }),
    h(ImportResultActions, { count, confirmUndo, busy, onConfirmUndo: noop, onUndo: noop, onFinish: noop })));
  const names = (view: ReturnType<typeof result>) => view.all("button").map((button) => button.name);
  assert.deepEqual(names(result(10, false)), ["가져오기 되돌리기", "내역 보기"]);
  assert.match(result(10, true).get("status").text, /기존 거래는 그대로 남아요/);
  assert.deepEqual(names(result(10, true)), ["취소", "10건 삭제"]);
  assert.deepEqual(names(result(10, true, true)), ["취소", "되돌리는 중…"]);
  assert.match(result(0, true).get("status").text, /모두 되돌렸어요/);
  assert.deepEqual(names(result(0, true)), ["닫기"]);
});
