import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { AppFrame, MAIN_ID, SidebarView, Topbar } from "@/components/Shell";
import { ModalEditActions, type ModalAction } from "@/components/ModalActions";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { SheetFormActions } from "@/screens/mobile/sheets/SheetFormActions";
import { ChipFilter, ChipNav } from "@/screens/mobile/shared/ChipRow";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";

const noop = () => {};

test("사이드바는 현재 화면 하나만 알리고 로그인한 사람에게만 로그아웃을 보인다", () => {
  const guest = render(h(SidebarView, { active: "txns", name: "방문자", planLabel: "로그인 필요" }));
  assert.deepEqual(guest.all("link").filter((link) => link.attrs["aria-current"]).map((link) => link.name), ["거래"]);
  assert.equal(guest.all("button", "로그아웃").length, 0);
  assert.equal(guest.all("link", /Dayflow Pro/).length, 0);

  const free = render(h(SidebarView, { active: "settings", name: "민지", planLabel: "무료 플랜", offer: "월 ₩3,900", onSignOut: noop }));
  assert.equal(free.get("link", "환경설정").attrs["aria-current"], "page");
  assert.equal(free.all("button", "로그아웃").length, 1);
  assert.match(free.get("link", /Dayflow Pro/).name, /월 ₩3,900/);
});

test("틀은 사이드바가 없어도 본문 바로가기를 둔다", () => {
  const view = render(h(AppFrame, null, h("main", { id: MAIN_ID }, "본문")));
  assert.equal(view.get("link", "본문으로 바로가기").attrs.href, `#${MAIN_ID}`);
  assert.equal(view.all("complementary").length, 0);
});

test("홈 상단 줄은 받은 날짜를 쓰고 정한 순서로 버튼을 놓는다", () => {
  const view = render(h(Topbar, {
    today: new Date(2026, 11, 23), onQuickEntry: noop, onSearch: noop, onToggleDark: noop,
    widgetSlot: h("button", null, "위젯 편집"), timerSlot: h("button", null, "집중 타이머"),
  }));
  assert.match(view.text, /12월 23일 수요일/);
  assert.equal(view.get("heading").name, "오늘도 차근차근 적어봐요");
  assert.equal(view.field("빠른 기록").attrs.type, "text");
  assert.deepEqual(view.all("button").map((button) => button.name), ["검색", "집중 타이머", "위젯 편집", "다크 모드로 바꾸기"]);
  // 기기를 알기 전에는 맥 기호를 보이지 않는다.
  assert.match(view.text, /검색\s*Ctrl K/);
});

test("모달 바닥 줄은 추가·수정·삭제 확인·저장 중을 구분한다", () => {
  const view = (props: Partial<Parameters<typeof ModalEditActions>[0]>, action: Partial<ModalAction> = {}) => {
    const rendered = render(h(ModalEditActions, {
      action: { busy: false, error: "", clearError: noop, close: noop, ...action } as ModalAction,
      formId: "f", isExisting: false, confirmDelete: false, setConfirmDelete: noop, ...props,
    }));
    return { rendered, names: rendered.all("button").map((button) => button.name) };
  };
  assert.deepEqual(view({ onBack: noop }).names, ["한 줄로 적기", "취소", "추가하기"]);
  assert.deepEqual(view({ isExisting: true, onDelete: noop }).names, ["삭제", "취소", "저장하기"]);
  const confirm = view({ isExisting: true, onDelete: noop, confirmDelete: true });
  assert.deepEqual(confirm.names, ["아니요", "네, 삭제"]);
  assert.equal(confirm.rendered.get("group").name, "정말 삭제할까요?");
  const busy = view({}, { busy: true, error: "저장하지 못했어요" });
  assert.equal(busy.rendered.get("status").text, "저장 중…");
  assert.equal(busy.rendered.get("alert").text, "저장하지 못했어요");
});

test("시트는 제목과 설명을 대화상자에 잇고 오류를 알린다", () => {
  const view = render(h(Sheet, { open: true, onClose: noop, title: "빠른 기록", description: "한 줄로 적어요", error: "저장하지 못했어요", children: "본문" }));
  const dialog = view.get("dialog", "빠른 기록");
  assert.equal(view.description(dialog), "한 줄로 적어요");
  assert.equal(view.get("alert").text, "저장하지 못했어요");
  assert.equal(view.all("button", "닫기").length, 1);
});

test("시트 바닥 줄은 왼쪽 버튼, 삭제, 삭제 확인을 구분한다", () => {
  const names = (confirmingDelete: boolean, deleting: boolean) => render(h(SheetFormActions, {
    formId: "f", submitLabel: "저장하기", action: { busy: false, confirmingDelete, setDeleteConfirmation: noop },
    leading: deleting ? undefined : h("button", null, "빠른 기록"),
    deleteAction: deleting ? { message: "이 거래를 삭제할까요?", onConfirm: noop } : undefined,
  })).all("button").map((button) => button.name);
  assert.deepEqual(names(false, false), ["빠른 기록", "저장하기"]);
  assert.deepEqual(names(false, true), ["삭제", "저장하기"]);
  assert.deepEqual(names(true, true), ["아니요", "삭제"]);
});

test("칩 줄은 보기 나누기와 거르기를 다르게 알린다", () => {
  const props = { options: [{ value: "a", label: "내역" }, { value: "b", label: "예산" }], value: "b", onChange: noop };
  const nav = render(h(ChipNav, { ...props, "aria-label": "거래 보기" }));
  assert.equal(nav.get("navigation").name, "거래 보기");
  assert.deepEqual(nav.all("button").map((chip) => chip.attrs["aria-current"]), [undefined, "page"]);
  const filter = render(h(ChipFilter, { ...props, "aria-label": "폴더" }));
  assert.equal(filter.get("group").name, "폴더");
  assert.deepEqual(filter.all("button").map((chip) => chip.attrs["aria-pressed"]), ["false", "true"]);
});

test("모바일 화면 머리는 뒤로 버튼과 h1 하나를 둔다", () => {
  const view = render(h(SubHeader, { title: "구독 관리", onBack: noop, description: "설명" }));
  assert.equal(view.get("heading").tag, "h1");
  assert.equal(view.get("button").name, "뒤로");
});
