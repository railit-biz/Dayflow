/**
 * 항목이 옮겨지거나 사라진 뒤의 포커스를 정한다. 그 항목에 있던 포커스만 옮기고,
 * 저장하는 사이 사용자가 다른 곳으로 갔으면 건드리지 않는다.
 * 저장하기 전에 부르고, 돌려준 함수는 저장에 성공한 뒤 부른다.
 */
export function keepFocus(
  row: HTMLElement | null,
  target: () => HTMLElement | null | undefined,
): (() => void) | undefined {
  if (!row?.contains(document.activeElement)) return undefined;
  return () => {
    const active = document.activeElement;
    if (active && active !== document.body && !row.contains(active)) return;
    target()?.focus();
  };
}

/** 지운 뒤 포커스를 받을 이웃 항목. 다음 항목, 없으면 앞 항목. 지우기 전에 부른다. */
export function neighborRow(row: HTMLElement | null): HTMLElement | null {
  return (row?.nextElementSibling ?? row?.previousElementSibling ?? null) as HTMLElement | null;
}
