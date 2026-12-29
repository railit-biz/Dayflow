import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { guideBlocks, guideTokenMatches, headingId } from "@/lib/guide";

const SECRET = "0123456789abcdef0123";

test("비밀 링크는 값이 정확히 맞을 때만 열리고, 비었거나 짧은 값으로는 켜지지 않는다", () => {
  assert.equal(guideTokenMatches(SECRET, SECRET), true);
  for (const wrong of ["", SECRET.slice(1), SECRET + "0", SECRET.toUpperCase()]) assert.equal(guideTokenMatches(wrong, SECRET), false);
  for (const off of [undefined, "", "short"]) assert.equal(guideTokenMatches(off ?? "", off), false);
});

test("그림은 코드로 남기고, 다른 문서로 가는 링크는 글자만 남긴다", () => {
  const blocks = guideBlocks("# 제목\n\n[안](#1-지도) [밖](https://example.com) [문서](features.md)\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\n<script>alert(1)</script>");
  assert.deepEqual(blocks.map((block) => block.kind), ["html", "diagram", "html"]);
  const [first, diagram, last] = blocks;
  assert.ok(first.kind === "html" && diagram.kind === "diagram" && last.kind === "html");
  assert.match(first.html, /<h1 id="제목">/);
  assert.match(first.html, /<a href="#1-지도">안<\/a>/);
  assert.match(first.html, /href="https:\/\/example\.com"[^>]*noreferrer/);
  assert.match(first.html, / 문서<\/p>/);
  assert.match(diagram.code, /A --> B/);
  assert.doesNotMatch(last.html, /<script/);
});

test("실제 문서의 그림이 모두 남고 페이지 안 링크가 있는 제목을 가리킨다", () => {
  const markdown = readFileSync("docs/wiki/overview.md", "utf8");
  const blocks = guideBlocks(markdown);
  assert.equal(blocks.filter((block) => block.kind === "diagram").length, markdown.match(/^```mermaid/gm)?.length);
  const html = blocks.map((block) => (block.kind === "html" ? block.html : "")).join("");
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(anchor), anchor);
  assert.equal(headingId("1. 서비스 지도"), "1-서비스-지도");
});
