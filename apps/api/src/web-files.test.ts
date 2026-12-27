import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { webFiles } from "./web-files.ts";

let dir: string;
let app: ReturnType<typeof webFiles>;

beforeAll(async () => {
	dir = await mkdtemp(join(tmpdir(), "web-files-"));
	await mkdir(join(dir, "assets"));
	await writeFile(join(dir, "_shell.html"), "枠");
	await writeFile(join(dir, "assets/index-abc.js"), "js");
	app = webFiles(dir);
});
afterAll(() => rm(dir, { recursive: true }));

test.each(["/", "/memos/1"])(
	"%s は、毎回確認させる画面の枠を返す",
	async (path) => {
		const response = await app.request(path);
		expect(await response.text()).toBe("枠");
		expect(response.headers.get("cache-control")).toBe("no-cache");
	},
);

test("ハッシュ付きのファイルは、長く保存させる", async () => {
	const response = await app.request("/assets/index-abc.js");
	expect(await response.text()).toBe("js");
	expect(response.headers.get("cache-control")).toContain("immutable");
});

test.each(["/api", "/api/no-such", "/assets/old.js"])(
	"%s は、枠ではなく404を返す",
	async (path) => {
		expect((await app.request(path)).status).toBe(404);
	},
);
