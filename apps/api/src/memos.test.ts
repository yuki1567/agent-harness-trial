import { testClient } from "hono/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createApp } from "./app.ts";
import { memos } from "./db/schema.ts";
import { startTestDb } from "./db/testing.ts";

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let client: ReturnType<typeof testClient<ReturnType<typeof createApp>>>;

beforeAll(async () => {
	testDb = await startTestDb();
	client = testClient(createApp(testDb.db));
});
beforeEach(() => testDb.db.delete(memos));
afterAll(() => testDb.stop());

test("追加したメモを新しい順に返す", async () => {
	const first = await client.api.memos.$post({ json: { body: "1つ目" } });
	expect(first.status).toBe(201);
	await client.api.memos.$post({ json: { body: "2つ目" } });

	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.body)).toEqual(["2つ目", "1つ目"]);
});

test("空のメモは400を返し、保存しない", async () => {
	const response = await client.api.memos.$post({ json: { body: " " } });

	expect(response.status).toBe(400);
	expect(await response.json()).toEqual({ message: "メモを入力してください" });
	expect(await (await client.api.memos.$get()).json()).toEqual([]);
});

test("メモの内容を直すと、一覧にも反映される", async () => {
	const created = await (
		await client.api.memos.$post({ json: { body: "間違い" } })
	).json();

	const response = await client.api.memos[":id"].$patch({
		param: { id: created.id },
		json: { body: "直した" },
	});

	expect(response.status).toBe(200);
	expect(await response.json()).toEqual({
		id: created.id,
		body: "直した",
		createdAt: created.createdAt,
	});
	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.body)).toEqual(["直した"]);
});

test("空や201文字のメモに直そうとすると400を返し、保存しない", async () => {
	const created = await (
		await client.api.memos.$post({ json: { body: "元" } })
	).json();

	const empty = await client.api.memos[":id"].$patch({
		param: { id: created.id },
		json: { body: " " },
	});
	const long = await client.api.memos[":id"].$patch({
		param: { id: created.id },
		json: { body: "あ".repeat(201) },
	});

	expect(empty.status).toBe(400);
	expect(await empty.json()).toEqual({ message: "メモを入力してください" });
	expect(long.status).toBe(400);
	expect(await long.json()).toEqual({
		message: "メモは200文字以内で入力してください",
	});
	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.body)).toEqual(["元"]);
});

test("存在しないメモを直そうとすると404を返す", async () => {
	const response = await client.api.memos[":id"].$patch({
		param: { id: "00000000-0000-4000-8000-000000000000" },
		json: { body: "直す" },
	});

	expect(response.status).toBe(404);
	expect(await response.json()).toEqual({ message: "メモが見つかりません" });
});
