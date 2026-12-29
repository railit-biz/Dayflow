import assert from "node:assert/strict";
import test from "node:test";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, PageSizes } from "pdf-lib";
import { buildPdf, pageSizeFor } from "../src/screens/tools/pdf";
import { calcLoan } from "../src/screens/loan/calculator";

test("PDF 내보내기는 원본 크기와 페이지 순서를 보존한다", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const file = new File([png], "pixel.png", { type: "image/png" });
  const first = { file, id: "1", url: "", w: 320, h: 180 };
  const second = { ...first, id: "2", w: 180, h: 320 };
  const pdf = await buildPdf([first, second], "or", "portrait");
  const doc = await PDFDocument.load(await pdf.arrayBuffer());
  assert.deepEqual(doc.getPages().map((page) => page.getSize()), [
    { width: 320, height: 180 }, { width: 180, height: 320 },
  ]);
  assert.deepEqual(pageSizeFor("a4", "landscape", first), [...PageSizes.A4].reverse());
});

const u16 = (n: number, little = false) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);

/** 크기와 EXIF 방향만 담은 가로 40, 세로 20 JPEG. 방향을 주지 않으면 EXIF 를 넣지 않는다 */
function jpeg(orientation?: number, little = false) {
  const word = (n: number) => u16(n, little);
  const long = (n: number) => (little ? [...word(n), 0, 0] : [0, 0, ...word(n)]);
  const segment = (marker: number, body: number[]) => [0xff, marker, ...u16(body.length + 2), ...body];
  const ascii = (value: string) => [...Buffer.from(value, "latin1")];
  const exif = orientation === undefined ? [] : [
    // 다른 APP1(XMP)이 먼저 오고, 방향 태그도 첫 항목이 아닌 경우까지 함께 본다.
    ...segment(0xe1, ascii("http://ns.adobe.com/xap/1.0/\0<x/>")),
    ...segment(0xe1, [
      ...ascii("Exif\0\0"), ...ascii(little ? "II" : "MM"), ...word(42), ...long(8), ...word(2),
      ...word(0x0100), ...word(3), ...long(1), ...word(40), 0, 0,
      ...word(0x0112), ...word(3), ...long(1), ...word(orientation), 0, 0,
      ...long(0),
    ]),
  ];
  return new Uint8Array([
    0xff, 0xd8, ...exif,
    ...segment(0xc0, [8, ...u16(20), ...u16(40), 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0]),
    0xff, 0xd9,
  ]);
}

/** 저장된 그림의 왼쪽 위, 오른쪽 위, 왼쪽 아래 꼭짓점이 PDF 쪽의 어디에 놓이는지 */
async function corners(bytes: Uint8Array, w: number, h: number, paper: "a4" | "or" = "or") {
  const file = new File([bytes as BlobPart], "photo.jpg", { type: "image/jpeg" });
  const pdf = await buildPdf([{ id: "1", file, url: "", w, h }], paper, "portrait");
  const doc = await PDFDocument.load(await pdf.arrayBuffer());
  const contents = doc.getPage(0).node.Contents();
  assert.ok(contents instanceof PDFArray);
  const ops = contents.asArray().map((ref) => {
    const stream = doc.context.lookup(ref);
    assert.ok(stream instanceof PDFRawStream);
    return Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
  }).join("\n");
  const matrices = [...ops.matchAll(/^(.+) cm$/gm)].map((m) => m[1].trim().split(/\s+/).map(Number));
  assert.ok(matrices.length > 0);
  return [[0, 1], [1, 1], [0, 0]].map((corner) =>
    matrices.reduceRight(([x, y], [a, b, c, d, e, f]) => [a * x + c * y + e, b * x + d * y + f], corner)
      .map((n) => Math.round(n * 100) / 100 + 0));
}

test("PDF 는 EXIF 방향대로 사진을 세워 넣는다", async () => {
  // [왼쪽 위, 오른쪽 위, 왼쪽 아래]. PDF 좌표는 왼쪽 아래가 원점이다.
  const upright = { tl: [0, 20], tr: [40, 20], bl: [0, 0], br: [40, 0] };
  const turned = { tl: [0, 40], tr: [20, 40], bl: [0, 0], br: [20, 0] };
  const expected: Record<number, number[][]> = {
    1: [upright.tl, upright.tr, upright.bl],
    2: [upright.tr, upright.tl, upright.br],
    3: [upright.br, upright.bl, upright.tr],
    4: [upright.bl, upright.br, upright.tl],
    5: [turned.tl, turned.bl, turned.tr],
    6: [turned.tr, turned.br, turned.tl],
    7: [turned.br, turned.tr, turned.bl],
    8: [turned.bl, turned.tl, turned.br],
  };
  for (const [key, value] of Object.entries(expected)) {
    const [w, h] = Number(key) >= 5 ? [20, 40] : [40, 20];
    for (const little of [false, true]) {
      assert.deepEqual(await corners(jpeg(Number(key), little), w, h), value, `방향 ${key}, II=${little}`);
    }
  }
});

test("PDF 는 세워 찍은 사진을 A4 쪽 가운데에 높이를 채워 넣는다", async () => {
  const [pw, ph] = PageSizes.A4;
  const round = (n: number) => Math.round(n * 100) / 100;
  const left = round((pw - ph / 2) / 2);
  const right = round((pw + ph / 2) / 2);
  assert.deepEqual(await corners(jpeg(6), 20, 40, "a4"), [[right, round(ph)], [right, 0], [left, round(ph)]]);
});

test("EXIF 가 없거나 깨졌거나 방향 값이 이상한 JPEG 는 그대로 넣는다", async () => {
  const upright = [[0, 20], [40, 20], [0, 0]];
  const broken = jpeg(6);
  // 태그 목록 위치를 파일 밖으로 돌린다.
  broken.set([0xff, 0xff, 0xff, 0xf0], Buffer.from(broken).indexOf("MM") + 4);
  for (const bytes of [jpeg(), jpeg(0), jpeg(9), broken]) {
    assert.deepEqual(await corners(bytes, 40, 20), upright);
  }
});

test("만기일시 한 회차에서 월 이자와 원금 포함 납입액을 구분한다", () => {
  const result = calcLoan({ principal: 120000, annualRate: 10, months: 1, graceMonths: 0, type: "balloon" });
  assert.equal(result.fixedPay, 1000);
  assert.equal(result.totalPay, 121000);
});

test("극소 금리와 거치기간에서도 균등 납입액이 유한하고 원금이 보존된다", () => {
  for (const annualRate of [0, 1e-16, 3.5, 30]) {
    const result = calcLoan({ principal: 120000, annualRate, months: 12, graceMonths: 2, type: "equal-payment" });
    assert.ok(Number.isFinite(result.fixedPay));
    if (annualRate < 1e-10) assert.equal(result.fixedPay, 12000);
    assert.equal(result.totalPay - result.totalInterest, 120000);
    assert.equal(result.schedule.at(-1)?.balance, 0);
  }
});

test("투명한 WebP 는 흰 바탕 위에 그려 JPEG 로 바꾼다", async (t) => {
  const steps: unknown[] = [];
  const context = {
    fillStyle: "",
    fillRect(...area: number[]) { steps.push([this.fillStyle, ...area]); },
    drawImage() { steps.push("그림"); },
  };
  const canvas = {
    width: 0, height: 0, getContext: () => context,
    toBlob: (done: (blob: Blob) => void) => done(new Blob([jpeg() as BlobPart])),
  };
  class FakeImage {
    naturalWidth = 40;
    naturalHeight = 20;
    onload?: () => void;
    set src(_url: string) { queueMicrotask(() => this.onload?.()); }
  }
  const globals = { Image: FakeImage, document: { createElement: () => canvas } };
  const before = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  t.after(() => {
    for (const [key, value] of before) {
      if (value) Object.defineProperty(globalThis, key, value);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true });

  const file = new File(["webp"], "logo.webp", { type: "image/webp" });
  await buildPdf([{ id: "1", file, url: "", w: 40, h: 20 }], "or", "portrait");
  assert.deepEqual(steps, [["white", 0, 0, 40, 20], "그림"]);
});
