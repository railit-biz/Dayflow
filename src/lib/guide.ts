// 비밀 링크로 여는 "서비스 한눈에" 페이지. 문서 원본은 docs/wiki/overview.md 하나다.
import { createHash, timingSafeEqual } from "node:crypto";
import MarkdownIt from "markdown-it";

/** 이보다 짧은 값은 추측할 수 있어 켜지 않는다. */
const MIN_TOKEN_LENGTH = 20;

/** 주소의 값이 맞는지. 환경 변수가 비었거나 짧으면 아무 값도 맞지 않는다. */
export function guideTokenMatches(token: string, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_TOKEN_LENGTH) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(token), digest(secret));
}

export type GuideBlock = { kind: "html"; html: string } | { kind: "diagram"; code: string; title: string };

/** GitHub 과 같은 방식의 제목 주소. 문서 안의 #링크가 그대로 맞는다. */
export function headingId(text: string): string {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

/** 마크다운을 화면에 그릴 조각으로 나눈다. mermaid 그림은 브라우저가 그리도록 코드로 남긴다. */
export function guideBlocks(markdown: string): GuideBlock[] {
  const md = new MarkdownIt({ html: false, linkify: true });
  const tokens = md.parse(markdown, {});
  const blocks: GuideBlock[] = [];
  let start = 0;
  let title = "서비스";
  const flush = (end: number) => {
    const html = md.renderer.render(tokens.slice(start, end), md.options, {}).trim();
    if (html) blocks.push({ kind: "html", html });
  };
  tokens.forEach((token, index) => {
    if (token.type === "heading_open") {
      title = tokens[index + 1].content;
      token.attrSet("id", headingId(title));
    }
    // 저장소의 다른 문서로 가는 링크는 이 페이지에서 열 수 없어 글자만 남긴다.
    let keep = true;
    for (const child of token.children ?? []) {
      if (child.type === "link_open") {
        const href = child.attrGet("href") ?? "";
        keep = /^(https?:|#)/.test(href);
        if (keep && href.startsWith("http")) {
          child.attrSet("target", "_blank");
          child.attrSet("rel", "noopener noreferrer");
        } else if (keep) child.attrSet("href", decodeURIComponent(href));
      }
      if (!keep && (child.type === "link_open" || child.type === "link_close")) child.hidden = true;
      if (child.type === "link_close") keep = true;
    }
    if (token.children) token.children = token.children.filter((child) => !child.hidden);
    if (token.type === "fence" && token.info.trim() === "mermaid") {
      flush(index);
      blocks.push({ kind: "diagram", code: token.content, title });
      start = index + 1;
    }
  });
  flush(tokens.length);
  return blocks;
}
