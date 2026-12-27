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
