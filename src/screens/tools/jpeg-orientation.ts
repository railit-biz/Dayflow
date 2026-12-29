/**
 * JPEG 의 EXIF 방향 값(1~8). 정보가 없거나 읽지 못하면 1(그대로)이다.
 * 휴대폰은 세워 찍은 사진도 눕혀 저장하고 방향만 따로 적어 둔다.
 */
export function readJpegOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  try {
    if (view.getUint16(0) !== 0xffd8) return 1;
    let pos = 2;
    while (view.getUint8(pos) === 0xff) {
      const marker = view.getUint8(pos + 1);
      // 표시 앞에는 0xff 가 더 채워져 있을 수 있다.
      if (marker === 0xff) {
        pos += 1;
        continue;
      }
      // 여기부터는 그림 데이터라 EXIF 가 나오지 않는다.
      if (marker === 0xda || marker === 0xd9) return 1;
      const isExif =
        marker === 0xe1 && view.getUint32(pos + 4) === 0x45786966 && view.getUint16(pos + 8) === 0;
      if (isExif) return readTiffOrientation(view, pos + 10);
      pos += 2 + view.getUint16(pos + 2);
    }
  } catch (e) {
    // 중간에 잘린 파일이면 DataView 가 RangeError 를 던진다.
    if (!(e instanceof RangeError)) throw e;
  }
  return 1;
}

function readTiffOrientation(view: DataView, start: number): number {
  const little = view.getUint16(start) === 0x4949;
  const dir = start + view.getUint32(start + 4, little);
  const count = view.getUint16(dir, little);
  for (let i = 0; i < count; i += 1) {
    const entry = dir + 2 + i * 12;
    if (view.getUint16(entry, little) !== 0x0112) continue;
    const value = view.getUint16(entry + 8, little);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}

/** 5~8 은 90도 돌아가 있어 가로와 세로가 바뀐다 */
export const swapsSides = (orientation: number) => orientation >= 5;

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];

/**
 * 저장된 그림(가로세로 1)을 바로 세워 w × h 자리에 놓는 PDF 변환 행렬.
 * PDF 좌표는 왼쪽 아래가 원점이고 위로 갈수록 커진다.
 */
export function orientationMatrix(orientation: number, w: number, h: number): Matrix {
  switch (orientation) {
    case 2: return [-w, 0, 0, h, w, 0]; // 좌우 반전
    case 3: return [-w, 0, 0, -h, w, h]; // 180도
    case 4: return [w, 0, 0, -h, 0, h]; // 상하 반전
    case 5: return [0, -h, -w, 0, w, h]; // 90도 + 좌우 반전
    case 6: return [0, -h, w, 0, 0, h]; // 시계 방향 90도
    case 7: return [0, h, w, 0, 0, 0]; // 270도 + 좌우 반전
    case 8: return [0, h, -w, 0, w, 0]; // 시계 반대 방향 90도
    default: return [w, 0, 0, h, 0, 0];
  }
}
