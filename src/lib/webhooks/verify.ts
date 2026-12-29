// 결제 webhook 공용 서명 검증.
// LemonSqueezy 는 본문만, 토스는 "본문:발송 시각"을 서명하고 서명을 여러 개 보낼 수 있어 함수를 나눈다.
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * rawBody 를 secret 으로 HMAC-SHA256 서명한 값과 provided 서명을 상수시간 비교한다.
 * - 타이밍 어택 방어: timingSafeEqual (early-return 문자열 비교 금지).
 * - 길이 불일치 시 즉시 false (timingSafeEqual 는 동일 길이 버퍼만 허용).
 * - secret/provided 빈 값이면 false.
 *
 * @param encoding provided 서명의 인코딩. LemonSqueezy=hex(기본).
 */
export function verifyHmacSha256(
  rawBody: string,
  secret: string,
  provided: string,
  encoding: "hex" | "base64" = "hex",
): boolean {
  if (!secret || !provided) return false;

  if (encoding === "hex" && !/^[a-fA-F0-9]{64}$/.test(provided)) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest();
  let providedBuf: Buffer;
  try {
    providedBuf = Buffer.from(provided, encoding);
  } catch {
    return false;
  }
  if (providedBuf.length !== expected.length) return false;
  return timingSafeEqual(expected, providedBuf);
}

/**
 * 토스 웹훅 서명 검증. "{본문}:{transmission-time}" 을 보안 키 문자열(UTF-8 바이트, hex 디코딩 안 함)로
 * HMAC-SHA256 한 값이 "v1:<base64>,v1:<base64>" 중 하나와 같으면 true.
 *
 * @param rawBody 받은 바이트 그대로. 문자열로 바꾸면 BOM 등이 사라져 서명이 달라질 수 있다.
 */
export function verifyTossSignature(
  rawBody: Uint8Array,
  transmissionTime: string,
  secret: string,
  header: string,
): boolean {
  if (!secret || !transmissionTime || !header) return false;
  const expected = createHmac("sha256", secret).update(rawBody).update(`:${transmissionTime}`).digest();

  let matched = false;
  for (const part of header.split(",")) {
    const signature = part.trim();
    if (!signature.startsWith("v1:")) continue;
    const encoded = signature.slice(3).trim();
    // Buffer.from 은 잘못된 문자를 건너뛰므로 SHA-256(32바이트)의 base64 모양인지 먼저 본다.
    if (!/^[A-Za-z0-9+/]{43}=$/.test(encoded)) continue;
    const provided = Buffer.from(encoded, "base64");
    if (provided.length === expected.length && timingSafeEqual(expected, provided)) matched = true;
  }
  return matched;
}
