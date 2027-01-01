import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ComponentProps } from "react";
import { FormatToolbar } from "@/screens/memo/FormatToolbar";
import { formatTools } from "@/screens/memo/formatTools";
import { MemoActions } from "@/screens/memo/MemoActions";
import { MemoFolders } from "@/screens/memo/MemoFolders";
import { memoFolderItems, memoListSummary } from "@/screens/memo/memoList";
import { MemoListPane } from "@/screens/memo/MemoListPane";
import { MemoMeta } from "@/screens/memo/MemoMeta";
import { MemoNotices } from "@/screens/memo/MemoNotices";
import { MemoQuickResults } from "@/screens/memo/MemoQuickSearch";
import { MemoSharePanel } from "@/screens/memo/MemoSharePanel";
import { MemoStatusLine } from "@/screens/memo/MemoStatusLine";
import { MemoTitle } from "@/screens/memo/MemoTitle";
import { memoStats, saveStatusText, singleLine } from "@/screens/memo/memoStatus";
import { MemoList, StickyRail } from "@/screens/mobile/tabs/MemoView";
import type { MemoDoc } from "@/types";

const noop = () => {};
const memo = (id: number, patch: Partial<MemoDoc> = {}): MemoDoc => ({
  id, title: `메모 ${id}`, body: "", folder: "work", tags: [], starred: false, pinned: false, updated: "어제", word: 0, excerpt: "발췌", ...patch,
});
const facets = { folderCount: { work: 2 }, starredCount: 1, totalCount: 3 };
const folders = memoFolderItems(facets);

test("폴더 줄은 휴지통을 빼고 폴더마다 메모 수를 센다", () => {
  assert.deepEqual(folders.map(({ id, count }) => [id, count]), [["all", 3], ["starred", 1], ["work", 2], ["personal", 0], ["study", 0]]);
});

test("목록 머리는 폴더와 개수를, 검색 중에는 찾은 개수를 적는다", () => {
  assert.equal(memoListSummary("all", " ", 7), "전체 메모 7개");
  assert.equal(memoListSummary("study", "", 0), "공부 · 독서 0개");
  assert.equal(memoListSummary("all", "회의", 2), "찾은 메모 2개");
});

test("저장 상태는 실패를 가장 먼저, 그다음 남은 변경을 알린다", () => {
  assert.equal(saveStatusText("idle", false), "자동 저장");
  assert.equal(saveStatusText("saved", false), "저장했어요");
  assert.equal(saveStatusText("saved", true), "저장 중…");
  assert.equal(saveStatusText("error", true), "저장 실패");
});

test("빈 메모도 읽는 시간은 1분이고 400자마다 1분이다", () => {
  assert.equal(memoStats(0, 0).minutes, 1);
  assert.deepEqual(memoStats(1000, 200), { chars: 1000, words: 200, minutes: 3 });
});

test("제목에 붙여 넣은 줄바꿈은 띄어쓰기로 바꾸고 끝의 줄바꿈은 버린다", () => {
  assert.equal(singleLine("첫 줄\r\n  둘째 줄\n"), "첫 줄 둘째 줄");
  assert.equal(singleLine("쓰는 중 "), "쓰는 중 ");
});

test("메모 제목은 이름이 있는 입력칸이고 지금 값을 담는다", () => {
  assert.equal(render(h(MemoTitle, { value: "회고", onChange: noop, onCommit: noop, onEnter: noop })).field("메모 제목").text, "회고");
});

test("서식 줄은 여덟 개이고 켜고 끄지 않는 이미지에는 눌림 상태가 없다", () => {
  for (const compact of [false, true]) {
    const view = render(h(FormatToolbar, { groups: formatTools(null, { image: noop, link: noop }), compact }));
    view.get("toolbar", "서식");
    assert.deepEqual(view.all("button").map(({ name }) => name), ["제목", "굵게", "기울임", "목록", "체크리스트", "인용", "이미지", "링크"]);
    assert.equal(view.get("button", "이미지").attrs["aria-pressed"], undefined);
    assert.equal(view.get("button", "굵게").attrs["aria-pressed"], "false");
  }
});

const share: ComponentProps<typeof MemoSharePanel> = {
  available: true, url: null, busy: false, error: "", copied: false, load: async () => {}, toggle: async () => {}, copy: async () => {},
};
const actions = (patch: Partial<ComponentProps<typeof MemoActions>> = {}) => render(h(MemoActions, {
  memo: memo(1), updatedLabel: "어제", stats: memoStats(0, 0), share, deletePending: false, compact: false,
  onPin: noop, onStar: noop, onDelete: noop, ...patch,
}));

test("메모 동작은 켜짐·삭제 중 상태를 이름과 속성으로 알린다", () => {
  assert.deepEqual(actions().all("button").map(({ name }) => name), ["고정", "즐겨찾기", "메모 정보", "메모 공유", "메모 삭제"]);
  const on = actions({ memo: memo(1, { pinned: true, starred: true }) });
  assert.equal(on.get("button", "고정 해제").attrs["aria-pressed"], "true");
  on.get("button", "즐겨찾기 해제");
  // 지우는 동안에는 편집기 밖(모바일 머리)에 그려도 누를 수 없다.
  assert.equal(actions({ deletePending: true }).all("button").length, 0);
});

test("공유 창은 확인 중·꺼짐·켜짐·실패·데모를 구분한다", () => {
  const panel = (patch: Partial<typeof share>) => render(h(MemoSharePanel, { ...share, ...patch }));
  const loading = panel({ url: undefined });
  loading.get("status");
  assert.equal(loading.all("switch").length, 0);

  const off = panel({});
  assert.equal(off.get("switch", "링크로 공유").attrs["aria-checked"], "false");
  assert.equal(off.all("button", "복사").length, 0);

  const on = panel({ url: "https://dayflow.invalid/m/abc" });
  assert.equal(on.get("switch", "링크로 공유").attrs["aria-checked"], "true");
  on.field("공유 링크");
  on.get("button", "복사");
  panel({ url: "https://dayflow.invalid/m/abc", copied: true }).get("button", "복사했어요");

  // 상태를 모를 때는 켜짐이나 꺼짐으로 보이지 않게 한다.
  const failed = panel({ url: undefined, error: "공유 상태를 확인하지 못했어요." });
  failed.get("alert");
  failed.get("button", "다시 확인");
  assert.equal(failed.all("switch").length, 0);
  assert.equal(panel({ available: false }).all("switch").length, 0);
});

test("폴더와 태그를 고친다", () => {
  const props = { folder: "없어진 폴더", tags: ["회고"], onFolder: noop, onAddTag: noop, onRemoveTag: noop };
  const view = render(h(MemoMeta, props));
  view.get("combobox", "폴더");
  assert.equal(view.all("option", "없어진 폴더").length, 1);
  view.get("button", "회고 태그 빼기");
  view.get("button", "태그");
  // 편집 시각은 모바일에서만 넘긴다. PC 는 상태 줄에 적는다.
  assert.ok(!view.text.includes("최종 편집"));
  assert.ok(render(h(MemoMeta, { ...props, updatedLabel: "오늘 14:14" })).text.includes("최종 편집 오늘 14:14"));
});

test("실패가 없으면 안내를 그리지 않고, 저장 실패에만 다시 저장이 있다", () => {
  const props = { saveError: "", imageError: "", deleteError: "", onRetrySave: noop };
  assert.equal(render(h(MemoNotices, props)).html, "");
  const failed = render(h(MemoNotices, { ...props, saveError: "저장하지 못했어요" }));
  assert.equal(failed.get("alert").text, "저장하지 못했어요");
  failed.get("button", "다시 저장");
  assert.equal(render(h(MemoNotices, { ...props, deleteError: "삭제하지 못했어요" })).all("button").length, 0);
});

test("상태 줄은 저장 상태만 낭독 영역에 두고 편집 시각은 밖에 적는다", () => {
  const view = render(h(MemoStatusLine, { status: "자동 저장", stats: memoStats(402, 95), updatedLabel: "오늘 14:14" }));
  assert.equal(view.get("status").text, "자동 저장");
  assert.ok(view.text.includes("자동 저장 · 최종 편집 오늘 14:14"));
  assert.ok(view.text.includes("402자 · 95단어 · 읽는 시간 1분"));
});

test("폴더와 태그는 고른 것을 눌림 상태로 알린다", () => {
  const props = { folders, folder: "work", tags: ["회고", "독서"], search: "#회고", onFolder: noop, onSearch: noop };
  const view = render(h(MemoFolders, props));
  assert.deepEqual(view.all("button").filter(({ attrs }) => attrs["aria-pressed"] === "true").map(({ name }) => name), ["업무2", "#회고"]);
  assert.ok(render(h(MemoFolders, { ...props, tags: [] })).text.includes("아직 태그가 없어요"));
});

const pane = (patch: Partial<ComponentProps<typeof MemoListPane>> = {}) => render(h(MemoListPane, {
  filtered: [memo(1, { pinned: true, tags: ["가", "나", "다"] }), memo(2, { title: "", starred: true })], summary: "전체 메모 2개", selectedId: 2,
  search: "", setSearch: noop, sort: "updated", setSort: noop, busy: false, deletedRow: null, onSelect: noop, onToggleStar: noop, onDelete: noop, ...patch,
}));

test("PC 목록은 고른 메모와 즐겨찾기를 알리고 이름 없는 메모도 부를 수 있다", () => {
  const view = pane();
  view.get("region", "메모 목록");
  assert.equal(view.get("button", /^제목 없음.*어제$/).attrs["aria-current"], "true");
  assert.equal(view.get("button", "제목 없음 즐겨찾기").attrs["aria-pressed"], "true");
  view.get("button", "메모 1 메모 삭제");
  assert.ok(view.text.includes("고정됨 · 메모 1"));
  assert.ok(view.text.includes("#가 #나") && !view.text.includes("#다"));
  assert.equal(pane({ busy: true }).get("button", "메모 1 메모 삭제").attrs["aria-disabled"], "true");
});

test("PC 목록이 비면 폴더와 검색을 구분해 알린다", () => {
  assert.ok(pane({ filtered: [] }).text.includes("이 폴더엔 아직 메모가 없어요"));
  const searched = pane({ filtered: [], search: "없는 말" });
  assert.ok(searched.text.includes("검색과 맞는 메모가 없어요"));
  searched.get("button", "검색어 지우기");
});

test("메모 빠른 검색은 태그·발췌·폴더를 함께 보이고 고른 줄을 표시한다", () => {
  const view = render(h(MemoQuickResults, { results: [memo(1, { tags: ["회고"] }), memo(2)], selected: 1, onHover: noop, onPick: noop }));
  assert.deepEqual(view.all("button").map(({ attrs }) => attrs["data-active"]), ["false", "true"]);
  assert.ok(view.text.includes("#회고 · 발췌"));
  assert.ok(view.text.includes("업무"));
  assert.ok(render(h(MemoQuickResults, { results: [], selected: 0, onHover: noop, onPick: noop })).text.includes("일치하는 메모가 없어요"));
});

const list = (patch: Partial<ComponentProps<typeof MemoList>> = {}) => render(h(MemoList, {
  memos: [memo(1, { pinned: true, starred: true }), memo(2, { excerpt: "" })], status: "success", folders, folder: "all",
  onFolder: noop, onOpen: noop, onNew: noop, ...patch,
}));

test("모바일 목록은 시각과 발췌를 한 줄로 잇고 폴더 칩으로 거른다", () => {
  const view = list();
  view.get("button", "고정됨 메모 1 즐겨찾기어제 · 발췌");
  view.get("button", "메모 2어제");
  view.get("button", "새 메모");
  assert.equal(view.get("button", "전체 메모 3").attrs["aria-pressed"], "true");
  assert.equal(view.get("button", "업무 2").attrs["aria-pressed"], "false");
});

test("모바일 목록은 빈 상태·불러오는 중·실패를 구분한다", () => {
  assert.ok(list({ memos: [] }).text.includes("메모가 없어요"));
  assert.equal(list({ memos: [], status: "loading" }).get("status").text, "메모를 불러오고 있어요…");
  assert.equal(list({ memos: [], status: "error" }).get("alert").text, "메모를 불러오지 못했어요");
});

test("스티커 줄은 자리가 남을 때만 붙이기를 보이고 한도를 넘기면 안내한다", () => {
  const note = { id: 1, color: "yellow" as const, title: "목표", text: "마무리", date: "12월 23일" };
  const props = { notes: [note], limit: 3, canAdd: true, onOpen: noop };
  const view = render(h(StickyRail, props));
  view.get("button", "스티커 붙이기");
  assert.ok(view.text.includes("1 / 3"));
  const over = render(h(StickyRail, { ...props, canAdd: false, overMessage: "한도를 넘었어요" }));
  assert.equal(over.all("button", "스티커 붙이기").length, 0);
  assert.equal(over.get("status").text, "한도를 넘었어요");
});
