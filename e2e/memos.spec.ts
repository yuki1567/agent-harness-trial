import { randomUUID } from "node:crypto";
import { expect, test } from "./test.ts";

test("メモを追加すると一覧に表示され、読み込み直しても残る", async ({
	page,
}) => {
	const body = `牛乳を買う ${randomUUID()}`;
	await page.goto("/");
	await page.getByLabel("メモ", { exact: true }).fill(body);
	await page.getByRole("button", { name: "追加" }).click();

	const item = page.getByRole("listitem").filter({ hasText: body });
	await expect(item).toBeVisible();
	await expect(page.getByLabel("メモ", { exact: true })).toHaveValue("");

	await page.reload();
	await expect(item).toBeVisible();
});

test("メモのチェックボックスで完了と未完了を切り替えられ、読み込み直しても残る", async ({
	page,
}) => {
	const body = `牛乳を買う ${randomUUID()}`;
	await page.goto("/");
	await page.getByLabel("メモ", { exact: true }).fill(body);
	await page.getByRole("button", { name: "追加" }).click();

	const checkbox = page.getByRole("checkbox", { name: body });
	await expect(checkbox).not.toBeChecked();

	await checkbox.click();
	await expect(checkbox).toBeChecked();
	await page.reload();
	await expect(checkbox).toBeChecked();

	await checkbox.click();
	await expect(checkbox).not.toBeChecked();
	await page.reload();
	await expect(checkbox).not.toBeChecked();
});

test("空白だけのメモは追加されず、理由が表示される", async ({ page }) => {
	await page.goto("/");
	await page.getByLabel("メモ", { exact: true }).fill("   ");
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
