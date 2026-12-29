// 그리는 컴포넌트를 HTML 로 만들어 역할과 이름으로 확인하는 테스트 도우미. 쓰는 법은 아래 예시.
//
//   import { render } from "./support/render";   // 컴포넌트보다 먼저 가져온다(.css 를 빈 모듈로 바꾼다)
//   import { Notice } from "@/components/ui";
//
//   const view = render(createElement(Notice, { role: "status", children: "저장했어요" }));
//   assert.equal(view.get("status").text, "저장했어요");
//   assert.equal(view.all("button").length, 0);
//
// 서버 렌더라 effect 와 클릭은 실행되지 않는다. 누르고 움직이는 흐름은 e2e 로 확인한다.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Node 는 CSS 를 읽지 못하고, server-only 는 Next 번들러 밖에서 항상 던진다. 둘 다 빈 모듈로 바꾼다.
// 클래스 이름은 테스트가 붙잡을 대상이 아니라서 비워 둬도 된다.
const nodeRequire = createRequire(import.meta.url);
nodeRequire.extensions[".css"] = (module) => { module.exports = {}; };
const serverOnly = nodeRequire.resolve("server-only");
nodeRequire.cache[serverOnly] = { id: serverOnly, filename: serverOnly, loaded: true, exports: {} } as NodeJS.Module;

export interface RenderedElement {
  tag: string;
  role: string | null;
  /** 화면 낭독기가 읽는 이름: aria-labelledby → aria-label → <label> → alt → 글자 → title */
  name: string;
  /** 보이는 글자. aria-hidden 안의 글자와 화면 밖 글자도 들어간다. */
  text: string;
  attrs: Readonly<Record<string, string>>;
}

interface Node {
  tag: string;
  attrs: Record<string, string>;
  children: Array<Node | string>;
}

const VOID = new Set(["area", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const BLOCK = new Set(["address", "article", "aside", "caption", "dd", "div", "dl", "dt", "fieldset", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "legend", "li", "main", "nav", "ol", "p", "section", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul", "br"]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'", nbsp: "\u00a0" };
const decode = (value: string) => value.replace(/&(#?\w+);/g, (match, name: string) => ENTITIES[name] ?? match);
const squeeze = (value: string) => value.replace(/\s+/g, " ").trim();

// renderToStaticMarkup 이 만든 HTML 만 읽는다. 닫는 태그가 모두 있고 속성은 큰따옴표로 감싸여 있다.
function parse(html: string): Node {
  const root: Node = { tag: "#root", attrs: {}, children: [] };
  const stack = [root];
  for (const [, close, open, rawAttrs, text] of html.matchAll(/<\/([\w-]+)>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g)) {
    const parent = stack[stack.length - 1];
    if (text !== undefined) parent.children.push(decode(text));
    else if (close !== undefined) {
      assert.equal(parent.tag, close.toLowerCase(), "닫는 태그가 맞지 않아요");
      stack.pop();
    } else {
      const attrs: Record<string, string> = {};
      for (const [, name, value] of rawAttrs.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) attrs[name.toLowerCase()] = decode(value ?? "");
      const node: Node = { tag: open.toLowerCase(), attrs, children: [] };
      parent.children.push(node);
      if (!VOID.has(node.tag)) stack.push(node);
    }
  }
  return root;
}

function textOf(node: Node | string, visibleOnly = false): string {
  if (typeof node === "string") return node;
  if (visibleOnly && node.attrs["aria-hidden"] === "true") return "";
  if (visibleOnly && node.tag === "img") return node.attrs.alt ?? "";
  const inner = node.children.map((child) =>
    visibleOnly && typeof child !== "string" && child.attrs["aria-label"] ? child.attrs["aria-label"] : textOf(child, visibleOnly)).join("");
  return BLOCK.has(node.tag) ? ` ${inner} ` : inner;
}

const INPUT_ROLES: Record<string, string> = { checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", button: "button", submit: "button" };
const TAG_ROLES: Record<string, string> = {
  button: "button", nav: "navigation", main: "main", aside: "complementary", ul: "list", ol: "list", li: "listitem", table: "table", tr: "row",
  td: "cell", th: "columnheader", h1: "heading", h2: "heading", h3: "heading", h4: "heading", select: "combobox", option: "option",
  textarea: "textbox", progress: "progressbar", dialog: "dialog", fieldset: "group", article: "article",
};

function roleOf({ tag, attrs }: Node): string | null {
  if (attrs.role) return attrs.role;
  if (tag === "a") return attrs.href === undefined ? null : "link";
  if (tag === "img") return attrs.alt === "" ? null : "img";
  if (tag === "th" && attrs.scope === "row") return "rowheader";
  if (tag === "section") return attrs["aria-label"] || attrs["aria-labelledby"] ? "region" : null;
  if (tag === "input") return attrs.type === "hidden" || attrs.type === "password" ? null : INPUT_ROLES[attrs.type ?? "text"] ?? "textbox";
  return TAG_ROLES[tag] ?? null;
}

// 이름을 글자에서 얻는 역할. 나머지(목록, 영역, 상태 등)는 aria-* 로 붙인 이름만 센다.
const NAMED_BY_TEXT = new Set(["button", "link", "heading", "cell", "columnheader", "rowheader", "option", "switch", "checkbox", "radio", "tab"]);

export function render(element: ReactElement) {
  const html = renderToStaticMarkup(element);
  const root = parse(html);
  const nodes: Array<{ node: Node; parents: Node[] }> = [];
  const visit = (node: Node, parents: Node[]) => {
    nodes.push({ node, parents });
    for (const child of node.children) if (typeof child !== "string") visit(child, [...parents, node]);
  };
  for (const child of root.children) if (typeof child !== "string") visit(child, []);

  const byId = (id: string) => nodes.find(({ node }) => node.attrs.id === id)?.node;
  const nameOf = ({ node, parents }: (typeof nodes)[number]): string => {
    const { attrs } = node;
    if (attrs["aria-labelledby"]) {
      return squeeze(attrs["aria-labelledby"].split(/\s+/).map((id) => {
        const target = byId(id);
        assert.ok(target, `aria-labelledby 가 가리키는 #${id} 가 없어요`);
        return target.attrs["aria-label"] ?? textOf(target, true);
      }).join(" "));
    }
    if (attrs["aria-label"]) return squeeze(attrs["aria-label"]);
    if (["input", "select", "textarea", "button"].includes(node.tag)) {
      const label = nodes.find((other) => other.node.tag === "label" && attrs.id !== undefined && other.node.attrs.for === attrs.id)?.node
        ?? parents.find((parent) => parent.tag === "label");
      if (label) return squeeze(textOf(label, true));
    }
    if (node.tag === "table") {
      const caption = node.children.find((child) => typeof child !== "string" && child.tag === "caption");
      if (caption) return squeeze(textOf(caption, true));
    }
    if (node.tag === "img") return squeeze(attrs.alt ?? "");
    const text = NAMED_BY_TEXT.has(roleOf(node) ?? "") ? squeeze(textOf(node, true)) : "";
    return text || squeeze(attrs.title ?? "");
  };
  const hidden = ({ node, parents }: (typeof nodes)[number]) =>
    [node, ...parents].some(({ attrs }) => attrs["aria-hidden"] === "true" || attrs.hidden !== undefined || attrs.inert !== undefined);
  const describe = (entry: (typeof nodes)[number]): RenderedElement => ({
    tag: entry.node.tag, role: roleOf(entry.node), name: nameOf(entry), text: squeeze(textOf(entry.node)), attrs: entry.node.attrs,
  });

  /** 역할이 같은 요소를 화면 순서대로. name 은 문자열이면 정확히, 정규식이면 일부만 맞아도 된다. 숨긴 요소는 뺀다. */
  const all = (role: string, name?: string | RegExp): RenderedElement[] => nodes
    .filter((entry) => roleOf(entry.node) === role && !hidden(entry))
    .map(describe)
    .filter((item) => name === undefined || (typeof name === "string" ? item.name === name : name.test(item.name)));

  /** 하나만 있어야 하는 요소. 없거나 둘 이상이면 실패한다. */
  const get = (role: string, name?: string | RegExp): RenderedElement => {
    const found = all(role, name);
    assert.equal(found.length, 1, `${role}${name === undefined ? "" : ` "${name}"`} 이(가) ${found.length}개예요. 있는 이름: ${all(role).map((item) => item.name).join(", ") || "없음"}`);
    return found[0];
  };

  /** 라벨로 입력칸 찾기. 비밀번호 칸처럼 역할이 없는 입력도 찾는다. */
  const field = (label: string): RenderedElement => {
    const found = nodes.filter(({ node }) => ["input", "select", "textarea"].includes(node.tag)).map(describe).filter((item) => item.name === label);
    assert.equal(found.length, 1, `"${label}" 입력칸이 ${found.length}개예요`);
    return found[0];
  };

  /** aria-describedby 로 이은 도움말·오류 문구 */
  const description = (item: RenderedElement): string =>
    squeeze((item.attrs["aria-describedby"] ?? "").split(/\s+/).filter(Boolean).map((id) => {
      const target = byId(id);
      assert.ok(target, `aria-describedby 가 가리키는 #${id} 가 없어요`);
      return textOf(target);
    }).join(" "));

  return { html, text: squeeze(textOf(root)), all, get, field, description };
}
