import test from "node:test";
import assert from "node:assert/strict";
import { toLocalYmd } from "@/lib/date";
import { parseEvent } from "@/lib/event-parse";

// 2026-12-30 은 수요일
const wed = new Date(2026, 11, 30);
const at = (input: string) => {
  const e = parseEvent(input, wed);
  assert.equal(e.error, undefined, input);
  return `${toLocalYmd(e.date)} ${String(e.hour).padStart(2, "0")}:${String(e.min).padStart(2, "0")}`;
};
const time = (input: string) => at(input).slice(11);

test("금요일 7시 저녁 약속은 오후 7시로 읽고 제목은 그대로 둔다", () => {
  assert.equal(at("금요일 7시 저녁 약속"), "2027-01-01 19:00");
  assert.equal(parseEvent("금요일 7시 저녁 약속", wed).title, "저녁 약속");
  assert.equal(parseEvent("저녁 7시 약속", wed).title, "저녁 약속");
});

test("때를 나타내는 말로 오전·오후를 정한다", () => {
  const cases: [string, string][] = [
    ["저녁 7시 약속", "19:00"], ["7:30 저녁 식사", "19:30"], ["저녁 6시 반 모임", "18:30"],
    ["밤 9시 통화", "21:00"], ["10시 밤 산책", "22:00"], ["9시에 밤에 통화", "21:00"], ["10시 군밤 사기", "10:00"], ["7시 회식", "19:00"],
    ["점심 12시 약속", "12:00"], ["점심 1시 약속", "13:00"], ["11시 30분 점심", "11:30"], ["낮 2시 미용실", "14:00"],
    ["아침 7시 조깅", "07:00"], ["6시 아침 운동", "06:00"], ["새벽 2시 경기", "02:00"], ["새벽 12시 30분 경기", "00:30"],
    ["아침 9시 저녁 메뉴 회의", "09:00"],
  ];
  for (const [input, expected] of cases) assert.equal(time(input), expected, input);
});

test("때를 알 수 없으면 1~6시는 오후, 7~12시는 적은 그대로 읽는다", () => {
  const cases: [string, string][] = [
    ["3시 회의", "15:00"], ["3:30 회의", "15:30"], ["6시 운동", "18:00"],
    ["7시 약속", "07:00"], ["10시 디자인 리뷰", "10:00"], ["12시 약속", "12:00"],
  ];
  for (const [input, expected] of cases) assert.equal(time(input), expected, input);
});

test("명시한 오전·오후와 24시간 표기는 바꾸지 않는다", () => {
  const cases: [string, string][] = [
    ["오전 7시 저녁 메뉴 회의", "07:00"], ["오전 3시 경기", "03:00"], ["오후 7시 아침 준비", "19:00"],
    ["오전 회의 3시", "03:00"], ["오전 12시 배포", "00:00"], ["오후 12시 약속", "12:00"],
    ["03:00 배포", "03:00"], ["07:00 저녁 메뉴 회의", "07:00"], ["19시 저녁", "19:00"], ["0시 배포", "00:00"],
  ];
  for (const [input, expected] of cases) assert.equal(time(input), expected, input);
});

test("밤 12시와 밤 1시는 그날 밤이 지난 다음 날짜로 잡는다", () => {
  assert.equal(at("내일 밤 12시 카운트다운"), "2027-01-01 00:00");
  assert.equal(at("오늘 밤 1시 경기"), "2026-12-31 01:00");
  assert.equal(at("오늘 밤 11시 영화"), "2026-12-30 23:00");
});

test("아침과 기상이 적힌 이른 시각은 오전으로 읽는다", () => {
  const cases: [string, string][] = [
    ["4시 기상", "04:00"], ["아침 4시 기상", "04:00"], ["아침에 3시 출발", "03:00"], ["4시 아침 낚시", "04:00"],
    ["3시 기상청 견학", "15:00"], ["3시 아침고요수목원", "15:00"], ["3시 출근", "15:00"], ["7시 출근", "07:00"],
  ];
  for (const [input, expected] of cases) assert.equal(time(input), expected, input);
});

test("밤·저녁이라고 적은 12시와 밤 1~3시는 어디에 적어도 다음 날짜로 넘긴다", () => {
  const cases: [string, string][] = [
    ["밤에 12시 통화", "2026-12-31 00:00"], ["저녁 12시 약속", "2026-12-31 00:00"],
    ["12시 밤 산책", "2026-12-31 00:00"], ["내일 저녁에 12시 약속", "2027-01-01 00:00"],
    ["1시 밤 산책", "2026-12-31 01:00"], ["밤에 1시 경기", "2026-12-31 01:00"],
    ["12시 회식", "2026-12-30 12:00"], ["점심 12시 저녁 약속 준비", "2026-12-30 12:00"],
  ];
  for (const [input, expected] of cases) assert.equal(at(input), expected, input);
  assert.equal(parseEvent("밤에 12시 통화", wed).title, "통화");
  assert.equal(parseEvent("저녁에 7시 약속", wed).title, "저녁 약속");
});

test("'저녁 메뉴'는 이야깃거리라 시각의 근거로 쓰지 않는다", () => {
  assert.equal(time("9시 저녁 메뉴 회의"), "09:00");
  assert.equal(time("저녁 9시 메뉴 회의"), "21:00");
});

test("걸리는 시간은 시작 시각으로 읽지 않는다", () => {
  assert.equal(parseEvent("내일 3시간 등산", wed).title, "3시간 등산");
  assert.equal(at("내일 10시 3시간 등산"), "2026-12-31 10:00");
});

test("요일만 적으면 다가오는 요일, 이번 주·다음 주를 적으면 그 주의 요일로 잡는다", () => {
  assert.equal(at("월요일 10시 디자인 리뷰"), "2027-01-04 10:00");
  assert.equal(at("이번 주 월요일 10시 회의"), "2026-12-28 10:00");
  assert.equal(at("이번주 금요일 10시 회의"), "2027-01-01 10:00");
  assert.equal(at("이번 주 일요일 10시 등산"), "2027-01-03 10:00");
  assert.equal(at("다음 주 월요일 10시 회의"), "2027-01-04 10:00");
  assert.equal(at("다음 주 금요일 10시 회의"), "2027-01-08 10:00");
  assert.equal(at("다다음 주 수요일 10시 회의"), "2027-01-13 10:00");
  assert.equal(parseEvent("다음 주 금요일 10시 회의", wed).title, "회의");
});
