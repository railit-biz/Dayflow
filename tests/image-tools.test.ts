import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ReactElement } from "react";
import CropPage from "../app/tools/crop/page";
import ToolsLayout from "../app/tools/layout";
import PdfPage from "../app/tools/pdf/page";
import { CropPreview } from "@/screens/tools/CropPreview";
import { croppedName, imageMeta, outputSize, RATIO_PRESETS, stepZoom } from "@/screens/tools/cropOptions";
import { CropSettings, type CropSettingsProps } from "@/screens/tools/CropSettings";
import type { PdfItem } from "@/screens/tools/pdf";
import { PdfPages, type PdfPagesProps } from "@/screens/tools/PdfPages";
import { PdfSettings, type PdfSettingsProps } from "@/screens/tools/PdfSettings";
import { defaultPdfName, failedMessage, moveItem, paperBadge, pdfFileName } from "@/screens/tools/pdfText";
import { ToolError, ToolPage } from "@/screens/tools/ToolPage";
import { hasSessionCookie, ToolShellProvider, toolShellState } from "@/screens/tools/toolShell";

const noop = () => {};
const inShell = (member: boolean, compact: boolean, children: ReactElement) =>
  render(h(ToolShellProvider, { value: { member, compact } }, children));

test("서버 HTML 에는 공개 머리줄, 제목, JSON-LD 가 있고 사이드바는 없다", () => {
  for (const [Page, title] of [[CropPage, "이미지 자르기"], [PdfPage, "이미지를 PDF로"]] as const) {
    const view = render(h(ToolsLayout, null, h(Page)));
    assert.deepEqual(view.all("heading").filter((item) => item.tag === "h1").map((item) => item.name), [title]);
    assert.deepEqual(view.all("navigation").map((item) => item.name), ["이미지 도구"]);
    assert.equal(view.get("main").attrs.id, "main-content");
    assert.equal(view.all("complementary").length, 0);
    assert.equal(view.all("button", "파일 선택").length, 1);
    assert.match(view.html, /application\/ld\+json/);
  }
});

test("로그인했거나 데모면 회원 틀, 세션 쿠키만 있고 확인 전이면 자리만 잡는다", () => {
  assert.equal(toolShellState("unknown", "live", false), "guest");
  assert.equal(toolShellState("unknown", "live", true), "pending");
  assert.equal(toolShellState("authed", "live", false), "member");
  assert.equal(toolShellState("guest", "mock", false), "member");
  // 만료된 쿠키는 확인 뒤 공개 화면으로 돌아간다.
  assert.equal(toolShellState("guest", "live", true), "guest");
});

test("세션 쿠키만 알아보고 로그인 진행 중 쿠키는 무시한다", () => {
  assert.equal(hasSessionCookie("a=1; sb-abc-auth-token.0=x; b=2"), true);
  assert.equal(hasSessionCookie("sb-abc-auth-token=x"), true);
  assert.equal(hasSessionCookie("sb-abc-auth-token-code-verifier=x"), false);
  assert.equal(hasSessionCookie(""), false);
});

test("로그인한 모바일은 제목 옆에 뒤로와 다른 도구를 두고 PC 버튼은 그리지 않는다", () => {
  const page = h(ToolPage, { tool: "crop", sub: "정보", actions: h("button", null, "저장") });
  const mobile = inShell(true, true, page);
  assert.equal(mobile.get("link", "뒤로").attrs.href, "/dashboard?mobile=menu");
  assert.equal(mobile.get("link", "이미지 → PDF").attrs.href, "/tools/pdf");
  assert.equal(mobile.get("heading").tag, "h1");
  assert.equal(mobile.all("button", "저장").length, 0);
  assert.equal(inShell(false, true, page).all("link").length, 0);
  const desktop = inShell(true, false, page);
  assert.equal(desktop.all("button", "저장").length, 1);
  assert.match(desktop.text, /정보/);
});

test("오류는 있을 때만 바로 알린다", () => {
  assert.equal(render(h(ToolError, { message: "읽지 못했어요" })).get("alert").text, "읽지 못했어요");
  assert.equal(render(h(ToolError, { message: null })).html, "");
});

test("SNS 비율은 정해진 크기로, 나머지는 잘라낸 크기로 저장한다", () => {
  const area = { x: 0, y: 0, width: 2520.4, height: 1679.6 };
  assert.deepEqual(outputSize(RATIO_PRESETS[0], area), { w: 2520, h: 1680 });
  assert.deepEqual(outputSize(RATIO_PRESETS[0], null), { w: 0, h: 0 });
  assert.deepEqual(outputSize(RATIO_PRESETS.find((p) => p.id === "yt")!, area), { w: 1280, h: 720 });
  assert.equal(croppedName("a.b.png", "jpg"), "a.b_cropped.jpg");
  assert.equal(stepZoom(3, 0.1), 3);
  assert.equal(stepZoom(0.5, -0.1), 0.5);
  assert.equal(stepZoom(1.1, 0.1), 1.2);
});

test("이미지 정보는 불러오는 중과 읽기 실패를 구분한다", () => {
  assert.equal(imageMeta({ w: 10, h: 20 }, false, 2048), "10 × 20 px · 2.0 KB");
  assert.match(imageMeta(null, false, 1), /불러오는 중/);
  assert.match(imageMeta(null, true, 1), /읽기 실패/);
});

test("미리보기의 확대 막대와 확대 버튼은 이름이 다르다", () => {
  const view = render(h(CropPreview, { size: { w: 1080, h: 1080 }, ratioLabel: "1 : 1", formatLabel: "JPG", zoom: 1.2, onZoom: noop, compact: false }));
  assert.equal(view.get("slider", "확대 배율").attrs["aria-valuetext"], "120%");
  assert.deepEqual(view.all("button").map((item) => item.name), ["축소", "확대", "맞춤"]);
  assert.match(view.get("region", "미리보기").text, /출력 1080 × 1080/);
});

const settings: CropSettingsProps = {
  ratioId: "free", onRatio: noop, customAspect: 4 / 3, onCustomAspect: noop, rotation: 90, onRotation: noop,
  flip: false, onFlip: noop, formatId: "jpeg", onFormat: noop, quality: 92, onQuality: noop, compact: false,
};

test("자유일 때만 가로세로 막대를, PNG 가 아닐 때만 품질을 보인다", () => {
  const free = render(h(CropSettings, settings));
  assert.deepEqual(free.all("slider").map((item) => item.name), ["가로 / 세로", "회전 각도", "품질"]);
  assert.equal(free.get("slider", "회전 각도").attrs["aria-valuetext"], "90°");
  assert.equal(free.all("button", /90도 회전$/).length, 2);
  const png = render(h(CropSettings, { ...settings, ratioId: "ig", formatId: "png", flip: true, compact: true }));
  assert.deepEqual(png.all("slider").map((item) => item.name), ["회전 각도"]);
  assert.deepEqual(png.all("button").filter((item) => item.attrs["aria-pressed"] === "true").map((item) => item.name), ["인스타 1080×1080", "좌우반전", "PNG"]);
});

const item = (id: string, w: number, height: number): PdfItem =>
  ({ id, file: new File(["x"], `${id}.png`), url: `blob:${id}`, w, h: height });
const pages: PdfPagesProps = {
  items: [item("a", 320, 180), item("b", 180, 320)], paper: "a4", orient: "portrait", status: "ready",
  onMove: noop, onRemove: noop, onAdd: noop, compact: false,
};

test("PDF 미리보기는 쪽마다 옮기기와 빼기를 두고 끝에서는 막는다", () => {
  const view = render(h(PdfPages, pages));
  assert.deepEqual(view.all("img").map((img) => img.name), ["a.png 쪽 미리보기", "b.png 쪽 미리보기"]);
  assert.ok("disabled" in view.get("button", "1페이지 앞으로").attrs);
  assert.ok(!("disabled" in view.get("button", "2페이지 앞으로").attrs));
  assert.ok("disabled" in view.get("button", "2페이지 뒤로").attrs);
  assert.equal(view.all("button", /빼기$/).length, 2);
  assert.match(view.get("region", "미리보기").text, /A4 세로/);
});

test("한 장이면 화살표를 숨기고, 만드는 중에는 모두 막는다", () => {
  assert.equal(render(h(PdfPages, { ...pages, items: pages.items.slice(0, 1) })).all("button", /페이지/).length, 0);
  const busy = render(h(PdfPages, { ...pages, status: "generating" }));
  assert.ok(busy.all("button").every((button) => "disabled" in button.attrs));
});

const pdfSettings: PdfSettingsProps = {
  paper: "a4", onPaper: noop, orient: "portrait", onOrient: noop, filename: "a.pdf", onFilename: noop, count: 2, status: "ready", compact: false,
};

test("원본 크기에서는 방향을 고를 수 없고 상태를 문장으로 알린다", () => {
  const view = render(h(PdfSettings, { ...pdfSettings, paper: "or", status: "empty", count: 0 }));
  assert.ok("disabled" in view.get("button", "가로").attrs);
  assert.equal(view.get("button", /^원본/).attrs["aria-pressed"], "true");
  assert.equal(view.get("status").text, "이미지를 추가해 주세요");
  assert.equal(view.field("파일명").attrs.value, "a.pdf");
  // 모바일은 아래 고정 줄이 상태를 보인다.
  assert.equal(render(h(PdfSettings, { ...pdfSettings, compact: true })).all("status").length, 0);
});

test("파일명과 용지 배지, 순서 바꾸기", () => {
  assert.equal(defaultPdfName(new Date(2026, 0, 5)), "document_2026-01-05.pdf");
  assert.equal(pdfFileName("  "), "document.pdf");
  assert.equal(pdfFileName("계약서"), "계약서.pdf");
  assert.equal(pdfFileName("A.PDF"), "A.PDF");
  assert.equal(paperBadge("lt", "landscape"), "Letter 가로");
  assert.equal(paperBadge("or", "landscape"), "원본");
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moveItem(["a", "b"], 0, 5), ["a", "b"]);
  assert.equal(failedMessage([]), null);
  assert.match(failedMessage(["x.png"]) ?? "", /^x\.png — /);
});
