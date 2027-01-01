import { randomUUID } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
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

for (const [name, width, height] of [
	["PC", 1280, 800],
	["スマホ", 390, 844],
] as const) {
	test.describe(`メモの編集（${name}）`, () => {
		test.use({ viewport: { width, height } });

		async function open(page: Page, request: APIRequestContext, body: string) {
			await request.post("/api/memos", { data: { body } });
			await page.goto("/");
			const item = page.getByRole("listitem").filter({ hasText: body });
			await expect(item).toBeVisible();
			await expect(item.getByRole("button", { name: "編集" })).toBeEnabled();
			return item;
		}

		test("編集して保存すると内容が変わり、読み込み直しても残る", async ({
			page,
			request,
		}) => {
			const id = randomUUID();
			const item = await open(page, request, `直す前 ${id}`);
			await item.getByRole("button", { name: "編集" }).click();
			const input = page.getByLabel("編集中のメモ");
			await expect(input).toHaveValue(`直す前 ${id}`);
			await input.fill(`直した ${id}`);
			await page.getByRole("button", { name: "保存" }).click();

			const saved = page
				.getByRole("listitem")
				.filter({ hasText: `直した ${id}` });
			await expect(saved).toBeVisible();
			await expect(saved.getByLabel("編集中のメモ")).toHaveCount(0);
			await page.reload();
			await expect(saved).toBeVisible();
			await expect(page.getByText(`直す前 ${id}`)).toHaveCount(0);
			expect(
				await page
					.locator("html")
					.evaluate((root) => root.scrollWidth <= root.clientWidth),
			).toBe(true);
		});

		test("空白のない長いメモでも編集ボタンが画面の中に収まる", async ({
			page,
			request,
		}) => {
			const id = randomUUID().replaceAll("-", "");
			const body = `${id}${"a".repeat(200 - id.length)}`;
			const item = await open(page, request, body);
			const box = await item
				.getByRole("button", { name: "編集" })
				.boundingBox();
			expect(box).not.toBeNull();
			expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
			expect(
				await page
					.locator("html")
					.evaluate((root) => root.scrollWidth <= root.clientWidth),
			).toBe(true);
		});

		test("やめると元の内容に戻る", async ({ page, request }) => {
			const id = randomUUID();
			const item = await open(page, request, `元の内容 ${id}`);
			await item.getByRole("button", { name: "編集" }).click();
			await page.getByLabel("編集中のメモ").fill("書き換え中");
			await page.getByRole("button", { name: "やめる" }).click();

			await expect(item).toContainText(`元の内容 ${id}`);
			await expect(page.getByLabel("編集中のメモ")).toHaveCount(0);
			await item.getByRole("button", { name: "編集" }).click();
			await expect(page.getByLabel("編集中のメモ")).toHaveValue(
				`元の内容 ${id}`,
			);
		});

		test("空や201文字以上では、追加と同じ文が出て保存されない", async ({
			page,
			request,
		}) => {
			const id = randomUUID();
			const item = await open(page, request, `変えない ${id}`);
			let sent = 0;
			page.on("request", (r) => {
				if (r.method() === "PATCH") sent++;
			});
			await item.getByRole("button", { name: "編集" }).click();
			const input = page.getByLabel("編集中のメモ");

			await input.fill("   ");
			await page.getByRole("button", { name: "保存" }).click();
			await expect(page.getByRole("alert")).toHaveText(
				"メモを入力してください",
			);

			await input.fill("あ".repeat(201));
			await page.getByRole("button", { name: "保存" }).click();
			await expect(page.getByRole("alert")).toHaveText(
				"メモは200文字以内で入力してください",
			);

			expect(sent).toBe(0);
			await page.reload();
			await expect(item).toContainText(`変えない ${id}`);
		});

		test("1文字と200文字までは保存できる", async ({ page, request }) => {
			const id = randomUUID();
			const item = await open(page, request, `境界 ${id}`);
			const max = id + "い".repeat(200 - id.length);

			await item.getByRole("button", { name: "編集" }).click();
			await page.getByLabel("編集中のメモ").fill(max);
			await page.getByRole("button", { name: "保存" }).click();
			await expect(page.getByLabel("編集中のメモ")).toHaveCount(0);
			await expect(page.getByRole("alert")).toHaveCount(0);
			await page.reload();
			const saved = page.getByRole("listitem").filter({ hasText: max });
			await expect(saved).toHaveCount(1);

			await expect(saved.getByRole("button", { name: "編集" })).toBeEnabled();
			await saved.getByRole("button", { name: "編集" }).click();
			await page.getByLabel("編集中のメモ").fill("ぬ");
			await page.getByRole("button", { name: "保存" }).click();
			await expect(page.getByLabel("編集中のメモ")).toHaveCount(0);
			await expect(page.getByRole("alert")).toHaveCount(0);
			await page.reload();
			await expect(page.getByText(max)).toHaveCount(0);
			await expect(
				page
					.getByRole("listitem")
					.filter({ hasText: /^ぬ編集$/ })
					.first(),
			).toBeVisible();
		});

		test("保存を続けて押しても、送信は1回だけになる", async ({
			page,
			request,
		}) => {
			const id = randomUUID();
			const item = await open(page, request, `連打 ${id}`);
			let sent = 0;
			await page.route("**/api/memos/*", async (route) => {
				sent++;
				await new Promise((resolve) => setTimeout(resolve, 500));
				await route.continue();
			});
			await item.getByRole("button", { name: "編集" }).click();
			await page.getByLabel("編集中のメモ").fill(`連打後 ${id}`);
			await page.getByRole("button", { name: "保存" }).evaluate((element) => {
				const button = element as unknown as { click(): void };
				button.click();
				button.click();
			});

			await expect(
				page.getByRole("listitem").filter({ hasText: `連打後 ${id}` }),
			).toBeVisible();
			expect(sent).toBe(1);
		});
	});
}

test("存在しないURLを開くと、ページがないことが表示される", async ({ page }, {
	project,
}) => {
	const response = await page.goto("/no-such-page");
	// SPAは、どのURLにも同じ静的ファイルを返す
	expect(response?.status()).toBe(project.name === "spa" ? 200 : 404);
	await expect(page.getByText("ページが見つかりません")).toBeVisible();
});
