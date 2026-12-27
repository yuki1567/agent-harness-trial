import { serveStatic } from "@hono/node-server/serve-static";
import { type Context, Hono } from "hono";

const cache = (value: string) => (_path: string, c: Context) =>
	c.header("Cache-Control", value);

/** SPAとしてビルドした画面を返す */
export function webFiles(dir: string) {
	const onFound = cache("no-cache");
	return (
		new Hono()
			.all("/api/*", (c) => c.notFound())
			// 名前に中身のハッシュが入っているので、変わらない
			.use(
				"/assets/*",
				serveStatic({
					root: dir,
					onFound: cache("public, max-age=31536000, immutable"),
				}),
			)
			// 入れ替えで消えた古いJSの代わりに、HTMLを返さない
			.all("/assets/*", (c) => c.notFound())
			.use(serveStatic({ root: dir, onFound }))
			.use(serveStatic({ path: `${dir}/_shell.html`, onFound }))
	);
}
