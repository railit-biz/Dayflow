/** 분류색 위 머리글자의 색: 어두운 글자, 밝은 글자, 화면 색을 따르는 글자. */
export type InitialTone = "onLight" | "onDark" | "onInk";

const channel = (hex: string) => {
  const value = parseInt(hex, 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

// 배경 휘도가 이보다 크면 흰 글자보다 검은 글자의 대비가 높다. 둘 중 하나는 늘 4.5:1 을 넘는다.
const DARK_TEXT_MIN = 0.179;

/** 구독 색은 데이터라 배경마다 대비가 높은 글자색을 고른다. */
export function initialTone(background: string): InitialTone {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(background);
  // 분류를 모르는 구독의 배경은 다크에서 밝아지는 --ink 계열 변수다.
  if (!hex) return "onInk";
  const [r, g, b] = hex.slice(1).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > DARK_TEXT_MIN ? "onLight" : "onDark";
}
