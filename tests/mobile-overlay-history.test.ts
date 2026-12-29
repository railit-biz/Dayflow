import assert from "node:assert/strict";
import test from "node:test";
import { OVERLAY_MARK, OverlayHistory } from "@/screens/mobile/overlayHistory";

type State = Record<string, unknown>;

/** 브라우저처럼 back()/forward() 를 나중에 처리하고 popstate 를 알리는 방문 기록. */
function fixture({ entries = [{ url: "/list", state: { __NA: true, tree: "list" } as State }] } = {}) {
  const deferred: Array<() => void> = [];
  let index = entries.length - 1;
  let left = false;
  /** 맨 위 시트의 닫기. false 면 닫기를 거절한다(저장 중, 확인 취소). */
  let allowClose = true;
  let closes = 0;

  const go = (delta: number) => {
    index += delta;
    if (index < 0) { left = true; index = 0; return; }
    if (index >= entries.length) { index = entries.length - 1; return; }
    overlay.handlePop();
  };
  const flush = () => { while (deferred.length) deferred.shift()?.(); };
  const overlay = new OverlayHistory({
    history: () => ({
      get state() { return entries[index].state; },
      pushState(state: State) {
        entries.splice(index + 1, entries.length, { url: entries[index].url, state });
        index++;
      },
      back() { deferred.push(() => go(-1)); },
    }),
    closeTop: () => { closes++; if (allowClose) overlay.sync(false); },
    defer: (run) => { deferred.push(run); },
    startTimeout: () => () => {},
  });
  const visit = (url: string) => (replace: boolean) => {
    const entry = { url, state: { __NA: true, tree: url } };
    if (replace) entries[index] = entry;
    else { entries.splice(index + 1, entries.length, entry); index++; }
  };

  return {
    overlay, flush, visit,
    back: () => { go(-1); flush(); },
    forward: () => { go(1); flush(); },
    setAllowClose: (value: boolean) => { allowClose = value; },
    get closes() { return closes; },
    get left() { return left; },
    get urls() { return entries.map(({ url }) => url); },
    get url() { return entries[index].url; },
    get state() { return entries[index].state; },
    get index() { return index; },
  };
}

test("첫 화면에서 연 시트는 뒤로가기로 시트만 닫히고 앱에 남는다", () => {
  const page = fixture();
  page.overlay.sync(true);
  assert.deepEqual(page.state, { __NA: true, tree: "list", [OVERLAY_MARK]: true });
  page.back();
  assert.equal(page.closes, 1);
  assert.equal(page.left, false);
  assert.equal(page.index, 0);
  page.back();
  assert.equal(page.left, true);
});

test("버튼으로 닫으면 넣은 기록을 되돌리고 닫기를 다시 부르지 않는다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.overlay.sync(false);
  page.flush();
  assert.equal(page.index, 0);
  assert.equal(page.closes, 0);
  page.overlay.sync(true);
  assert.equal(page.index, 1);
});

test("시트에서 다른 시트로 넘어가면 기록은 하나만 남는다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.overlay.sync(true);
  assert.equal(page.urls.length, 2);
  page.back();
  assert.equal(page.index, 0);
});

test("저장 중이거나 확인을 취소하면 시트와 기록이 그대로 남는다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.setAllowClose(false);
  page.back();
  page.back();
  assert.equal(page.closes, 2);
  assert.equal(page.index, 1);
  assert.equal(page.state[OVERLAY_MARK], true);
  page.setAllowClose(true);
  page.back();
  assert.equal(page.index, 0);
  assert.equal(page.left, false);
});

test("닫은 시트로 앞으로 가면 원래 화면으로 돌아온다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.back();
  page.forward();
  assert.equal(page.index, 0);
  assert.equal(page.closes, 1);
});

test("검색 시트에서 화면으로 이동하면 시트 기록 자리를 그 화면이 대신한다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.overlay.leave(page.visit("/memo"));
  page.overlay.sync(false);
  page.flush();
  assert.deepEqual(page.urls, ["/list", "/memo"]);
  assert.equal(page.url, "/memo");
  page.back();
  assert.equal(page.url, "/list");
  assert.equal(page.closes, 0);
});

test("시트를 닫자마자 이동하면 기록을 되돌린 다음 이동한다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.overlay.sync(false);
  page.overlay.leave(page.visit("/calendar"));
  assert.equal(page.url, "/list");
  page.flush();
  assert.deepEqual(page.urls, ["/list", "/calendar"]);
  assert.equal(page.url, "/calendar");
});

test("닫자마자 다시 연 시트도 뒤로가기로 닫힌다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.overlay.sync(false);
  page.overlay.sync(true);
  page.flush();
  assert.equal(page.index, 1);
  page.back();
  assert.equal(page.closes, 1);
  assert.equal(page.index, 0);
});

test("시트를 연 채 새로고침하면 남은 시트 기록을 한 번만 되돌린다", () => {
  const base = { url: "/list", state: { __NA: true } as State };
  const page = fixture({ entries: [base, { url: "/list", state: { __NA: true, [OVERLAY_MARK]: true } }] });
  // StrictMode 는 effect 를 두 번 실행한다.
  page.overlay.start();
  page.overlay.start();
  page.flush();
  assert.equal(page.index, 0);
  assert.equal(page.left, false);
});

test("시트 밖에서 화면이 바뀌었으면 새 화면의 기록을 되돌리지 않는다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.visit("/tools")(false);
  page.overlay.sync(false);
  page.flush();
  assert.equal(page.url, "/tools");
});

test("닫기가 저장을 기다리는 동안에는 기록을 지키고 저장이 끝나면 되돌린다", () => {
  const page = fixture();
  page.overlay.sync(true);
  page.setAllowClose(false);
  page.back();
  assert.equal(page.index, 1);
  // 새 메모의 저장이 끝나 화면이 뒤늦게 닫힌다.
  page.overlay.sync(false);
  page.flush();
  assert.equal(page.index, 0);
  assert.equal(page.closes, 1);
  assert.equal(page.left, false);
});

test("시트를 연 채 PC 화면으로 바뀌면 남은 시트 기록을 되돌린다", () => {
  const page = fixture();
  page.overlay.start();
  page.overlay.sync(true);
  page.overlay.stop();
  page.flush();
  assert.equal(page.index, 0);
  assert.equal(page.left, false);
});

test("정리한 직후 다시 시작하거나 시트가 없으면 기록을 되돌리지 않는다", () => {
  const page = fixture();
  page.overlay.start();
  page.overlay.stop();
  page.flush();
  assert.equal(page.index, 0);
  assert.equal(page.left, false);
  page.overlay.start();
  page.overlay.sync(true);
  page.overlay.stop();
  page.overlay.start();
  page.flush();
  assert.equal(page.index, 1);
});
