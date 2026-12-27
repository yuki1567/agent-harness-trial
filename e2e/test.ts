import { test as base, expect } from "@playwright/test";

export { expect };

// サーバーとブラウザで表示が食い違うと、Reactがエラーを出す
export const test = base.extend<{ noErrors: undefined }>({
	noErrors: [
		async ({ page }, use) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			page.on("console", (message) => {
				// 存在しないページが404で返るのは正しいので、ページ自体の状態コードは数えない
				if (message.type() === "error" && message.location().url !== page.url())
					errors.push(message.text());
			});
			await use(undefined);
			expect(errors).toEqual([]);
		},
		{ auto: true },
	],
});
