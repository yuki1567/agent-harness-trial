import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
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

test("追加した直後のメモは未完了", async () => {
	const response = await client.api.memos.$post({ json: { body: "牛乳" } });
	expect((await response.json()).done).toBe(false);

	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.done)).toEqual([false]);
});

test("すでにある行は未完了として扱う", async () => {
	await testDb.db.execute(
		sql`insert into memos (body) values ('前からあるメモ')`,
	);

	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.done)).toEqual([false]);
});

test("完了にして、もう一度押すと未完了に戻り、状態が保存される", async () => {
	const { id } = await (
		await client.api.memos.$post({ json: { body: "牛乳" } })
	).json();

	const done = await client.api.memos[":id"].$patch({
		param: { id },
		json: { done: true },
	});
	expect(done.status).toBe(200);
	expect(await done.json()).toMatchObject({ id, done: true });
	expect((await (await client.api.memos.$get()).json())[0]?.done).toBe(true);

	const undone = await client.api.memos[":id"].$patch({
		param: { id },
		json: { done: false },
	});
	expect(await undone.json()).toMatchObject({ id, done: false });
	expect((await (await client.api.memos.$get()).json())[0]?.done).toBe(false);
});

test("存在しないメモの状態を変えようとすると404を返す", async () => {
	const response = await client.api.memos[":id"].$patch({
		param: { id: randomUUID() },
		json: { done: true },
	});

	expect(response.status).toBe(404);
	expect(await response.json()).toEqual({ message: "メモが見つかりません" });
});

test("idの形が誤っていると400を返す", async () => {
	const response = await client.api.memos[":id"].$patch({
		param: { id: "abc" },
		json: { done: true },
	});

	expect(response.status).toBe(400);
});
