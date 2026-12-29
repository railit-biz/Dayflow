import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, startTransition, useInsertionEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { DashboardTitle } from "../app/dashboard/DashboardTitle";
import { documentTitle } from "@/lib/page-title";

// jsdom 없이 React 가 요소를 그리지 않는 컴포넌트를 커밋하는 데 필요한 만큼만 흉내 낸다.
// head 의 변경 알림은 브라우저처럼 마이크로태스크로 보낸다.
function fakeBrowser() {
  const observers = new Set<() => void>();
  let title = "";
  const document = {
    nodeType: 9,
    defaultView: {} as object,
    activeElement: null,
    head: {},
    addEventListener() {},
    get title() {
      return title;
    },
    set title(value: string) {
      title = value;
      queueMicrotask(() => observers.forEach((notify) => notify()));
    },
  };
  class HTMLIFrameElement {}
  const window = { document, HTMLIFrameElement, event: undefined };
  document.defaultView = window;
  class MutationObserver {
    constructor(private readonly notify: () => void) {}
    observe() {
      observers.add(this.notify);
    }
    disconnect() {
      observers.delete(this.notify);
    }
  }
  const container = {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: document,
    textContent: "",
    addEventListener() {},
  };
  Object.assign(globalThis, { window, document, MutationObserver });
  return { document, container: container as unknown as Element };
}

/** Next 가 새 화면의 metadata 제목을 커밋 안에서 head 에 넣는 것을 대신한다. */
function RouteTitle({ title }: { title: string }) {
  useInsertionEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}

function Screen({ path, title }: { path: string; title: string }) {
  return h(
    PathnameContext.Provider,
    { value: path },
    h(
      SearchParamsContext.Provider,
      { value: new URLSearchParams() },
      h(RouteTitle, { title: documentTitle(title) }),
      path.startsWith("/dashboard") && h(DashboardTitle, { mobile: false }),
    ),
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("대시보드 밖으로 이동하면 새 화면의 제목이 남는다", async () => {
  const { document, container } = fakeBrowser();
  const root = createRoot(container);
  // 바쁜 컴퓨터에서는 커밋이 늦다. 제목이 될 때까지 기다린 뒤, 그대로 남는지도 본다.
  const expectTitle = async (title: string) => {
    for (let tries = 0; document.title !== documentTitle(title) && tries < 200; tries += 1) await wait(10);
    await wait(50);
    assert.equal(document.title, documentTitle(title));
  };
  const go = async (path: string, title: string) => {
    startTransition(() => root.render(h(Screen, { path, title })));
    await expectTitle(title);
  };

  await go("/dashboard/txns", "거래");

  // 라우트 metadata 가 늦게 들어와도 지금 화면 이름으로 되돌린다.
  document.title = documentTitle("홈");
  await expectTitle("거래");

  await go("/dashboard/calendar", "캘린더");

  await go("/tools/crop", "이미지 자르기");
});
