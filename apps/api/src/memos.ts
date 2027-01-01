import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import { type Memo, memoSchema, newMemoSchema } from "shared";
import { z } from "zod";
import type { Db } from "./db/client.ts";
import { memos } from "./db/schema.ts";
import { errorSchema, validate } from "./validate.ts";

const toMemo = (row: typeof memos.$inferSelect): Memo => ({
	...row,
	createdAt: row.createdAt.toISOString(),
});

export function memoRoutes(db: Db) {
	return new Hono()
		.get(
			"/",
			describeRoute({
				summary: "メモ一覧取得",
				responses: {
					200: {
						description: "メモの一覧（新しい順）",
						content: {
							"application/json": { schema: resolver(z.array(memoSchema)) },
						},
					},
				},
			}),
			async (c) => {
				const rows = await db
					.select()
					.from(memos)
					.orderBy(desc(memos.createdAt));
				return c.json(rows.map(toMemo));
			},
		)
		.post(
			"/",
			describeRoute({
				summary: "メモ追加",
				responses: {
					201: {
						description: "追加したメモ",
						content: { "application/json": { schema: resolver(memoSchema) } },
					},
					400: {
						description: "入力の誤り",
						content: { "application/json": { schema: resolver(errorSchema) } },
					},
				},
			}),
			validate("json", newMemoSchema),
			async (c) => {
				const [row] = await db
					.insert(memos)
					.values(c.req.valid("json"))
					.returning();
				if (!row) throw new Error("メモを保存できませんでした");
				return c.json(toMemo(row), 201);
			},
		)
		.delete(
			"/:id",
			describeRoute({
				summary: "メモ削除",
				responses: {
					204: { description: "削除した" },
					404: {
						description: "メモが存在しない",
						content: { "application/json": { schema: resolver(errorSchema) } },
					},
				},
			}),
			async (c) => {
				const notFound = () => c.json({ message: "メモが見つかりません" }, 404);
				// uuidの形でないIDをDBに渡すと、型エラーで500になる
				const id = z.uuid().safeParse(c.req.param("id"));
				if (!id.success) return notFound();
				const deleted = await db
					.delete(memos)
					.where(eq(memos.id, id.data))
					.returning({ id: memos.id });
				if (deleted.length === 0) return notFound();
				return c.body(null, 204);
			},
		);
}
