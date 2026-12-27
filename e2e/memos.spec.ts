import { randomUUID } from "node:crypto";
import { expect, test } from "./test.ts";

test("メモを追加すると一覧に表示され、読み込み直しても残る", async ({
	page,
}) => {
	const body = `牛乳を買う ${randomUUID()}`;
	await page.goto("/");
	await page.getByLabel("メモ").fill(body);
	await page.getByRole("button", { name: "追加" }).click();

	const item = page.getByRole("listitem").filter({ hasText: body });
	await expect(item).toBeVisible();
	await expect(page.getByLabel("メモ")).toHaveValue("");

	await page.reload();
	await expect(item).toBeVisible();
});

test("空白だけのメモは追加されず、理由が表示される", async ({ page }) => {
	await page.goto("/");
	await page.getByLabel("メモ").fill("   ");
	await page.getByRole("button", { name: "追加" }).click();

	await expect(page.getByRole("alert")).toHaveText("メモを入力してください");
});

test("存在しないURLを開くと、ページがないことが表示される", async ({ page }, {
	project,
}) => {
	const response = await page.goto("/no-such-page");
	// SPAは、どのURLにも同じ静的ファイルを返す
	expect(response?.status()).toBe(project.name === "spa" ? 200 : 404);
	await expect(page.getByText("ページが見つかりません")).toBeVisible();
});
