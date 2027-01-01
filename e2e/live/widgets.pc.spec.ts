import type { Locator } from "playwright/test";
import { expect, signIn, test } from "./support/fixtures";

const box = async (target: Locator) => {
  const rect = await target.boundingBox();
  if (!rect) throw new Error("화면에 보이지 않아요");
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, left: rect.x, top: rect.y };
};

test("위젯 편집에서 옮긴 자리가 홈에 그대로 나오고 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await account.makePro();
  await signIn(page, account, "/dashboard");
  const main = page.getByRole("main");
  const board = main.getByRole("heading", { name: "내 보드", exact: true });
  const budget = main.getByRole("heading", { name: /^\d+월 예산$/ });
  const tasks = main.getByRole("heading", { name: "오늘 할 일", exact: true });
  const dialog = page.getByRole("dialog", { name: "홈 위젯 편집", exact: true });
  const wide = dialog.getByRole("list", { name: "넓은 칸", exact: true }).getByRole("listitem");
  const narrow = dialog.getByRole("list", { name: "좁은 칸", exact: true }).getByRole("listitem");
  const press = (name: string) => dialog.getByRole("button", { name, exact: true });

  await page.getByRole("button", { name: "홈 위젯 편집", exact: true }).click();
  await expect(wide).toHaveText(["예산", "내 보드", "최근 거래"]);

  await test.step("끌어서 같은 칸의 맨 아래로 옮긴다", async () => {
    const from = await box(wide.first().getByText("예산", { exact: true }));
    const to = await box(wide.last());
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    await expect(wide).toHaveText(["내 보드", "최근 거래", "예산"]);
  });

  await test.step("화살표로 옮기면 포커스가 그 위젯을 따라간다", async () => {
    await press("예산 위로").press("Enter");
    await expect(wide).toHaveText(["내 보드", "예산", "최근 거래"]);
    await expect(press("예산 위로")).toBeFocused();
  });

  await test.step("숨기면 아래로 모이고 좌우는 그대로다", async () => {
    await press("다가오는 일 숨기기").click();
    await expect(narrow).toHaveText(["오늘 할 일", "미니 캘린더"]);
    await expect(press("다가오는 일 다시 보이기")).toBeFocused();
    expect((await box(wide.first())).left).toBeLessThan((await box(narrow.first())).left);
  });

  await press("왼쪽·오른쪽 바꾸기").click();
  expect((await box(narrow.first())).left).toBeLessThan((await box(wide.first())).left);
  await press("배치 저장").click();
  await expect(dialog).toBeHidden();

  const check = async () => {
    await expect(board).toBeVisible();
    await expect(main.getByRole("heading", { name: "다가오는 일", exact: true })).toHaveCount(0);
    expect((await box(tasks)).left).toBeLessThan((await box(board)).left);
    expect((await box(board)).top).toBeLessThan((await box(budget)).top);
  };
  await check();
  await expect.poll(async () => JSON.stringify((await account.rows("profiles"))[0].preferences)).toContain("upcoming");
  await page.reload();
  await check();
});
