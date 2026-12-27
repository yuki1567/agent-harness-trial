import { Hono } from "hono";
import type { Db } from "./db/client.ts";
import { memoRoutes } from "./memos.ts";

// 画面側で型を使えるように、ルートはつなげて書く
export function createApp(db: Db) {
	return new Hono().basePath("/api").route("/memos", memoRoutes(db));
}

export type AppType = ReturnType<typeof createApp>;
