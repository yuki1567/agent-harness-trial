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

test("メモを削除すると、そのメモだけが一覧から消える", async () => {
	const target = await (
		await client.api.memos.$post({ json: { body: "消す" } })
	).json();
	const kept = await (
		await client.api.memos.$post({ json: { body: "残す" } })
	).json();

	const response = await client.api.memos[":id"].$delete({
		param: { id: target.id },
	});

	expect(response.status).toBe(204);
	const list = await (await client.api.memos.$get()).json();
	expect(list).toEqual([kept]);
});

test("真ん中のメモを削除しても、残りの順番は新しい順のまま", async () => {
	const [oldest, middle, newest] = [
		await (await client.api.memos.$post({ json: { body: "古い" } })).json(),
		await (await client.api.memos.$post({ json: { body: "真ん中" } })).json(),
		await (await client.api.memos.$post({ json: { body: "新しい" } })).json(),
	];

	const response = await client.api.memos[":id"].$delete({
		param: { id: middle.id },
	});

	expect(response.status).toBe(204);
	expect(await (await client.api.memos.$get()).json()).toEqual([
		newest,
		oldest,
	]);
});

test("メモを削除した後も、メモを追加でき、一番上に表示される", async () => {
	const target = await (
		await client.api.memos.$post({ json: { body: "消す" } })
	).json();
	const kept = await (
		await client.api.memos.$post({ json: { body: "残す" } })
	).json();
	await client.api.memos[":id"].$delete({ param: { id: target.id } });

	const added = await client.api.memos.$post({ json: { body: "追加" } });

	expect(added.status).toBe(201);
	const list = await (await client.api.memos.$get()).json();
	expect(list.map((memo) => memo.body)).toEqual(["追加", "残す"]);
	expect(list[1]).toEqual(kept);
});

test("本文が同じメモは、指定した1件だけが消える", async () => {
	const first = await (
		await client.api.memos.$post({ json: { body: "同じ本文" } })
	).json();
	const second = await (
		await client.api.memos.$post({ json: { body: "同じ本文" } })
	).json();

	const response = await client.api.memos[":id"].$delete({
		param: { id: first.id },
	});

	expect(response.status).toBe(204);
	expect(await (await client.api.memos.$get()).json()).toEqual([second]);
});

test("削除済みのメモをもう一度削除すると404を返す", async () => {
	const target = await (
		await client.api.memos.$post({ json: { body: "消す" } })
	).json();
	await client.api.memos[":id"].$delete({ param: { id: target.id } });

	const response = await client.api.memos[":id"].$delete({
		param: { id: target.id },
	});

	expect(response.status).toBe(404);
	expect(await response.json()).toEqual({ message: "メモが見つかりません" });
});

test("存在しないメモの削除は404を返し、一覧は変わらない", async () => {
	const kept = await (
		await client.api.memos.$post({ json: { body: "残す" } })
	).json();

	const response = await client.api.memos[":id"].$delete({
		param: { id: "7b1f4c3e-5a2d-4e8b-9c6f-0d1e2f3a4b5c" },
	});

	expect(response.status).toBe(404);
	expect(await response.json()).toEqual({ message: "メモが見つかりません" });
	expect(await (await client.api.memos.$get()).json()).toEqual([kept]);
});

test("uuidの形でないIDの削除も404を返す", async () => {
	const response = await client.api.memos[":id"].$delete({
		param: { id: "abc" },
	});

	expect(response.status).toBe(404);
});

test("空のメモは400を返し、保存しない", async () => {
	const response = await client.api.memos.$post({ json: { body: " " } });

	expect(response.status).toBe(400);
	expect(await response.json()).toEqual({ message: "メモを入力してください" });
	expect(await (await client.api.memos.$get()).json()).toEqual([]);
});
