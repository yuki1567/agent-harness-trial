import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

/** SSRでビルドした画面を動かす */
export async function createWebServer(dist: string) {
	const { default: entry } = await import(`${dist}/server/server.js`);
	const root = `${dist}/client`;
	return (
		new Hono()
			// 名前に中身のハッシュが入っているので、変わらない
			.use(
				"/assets/*",
				serveStatic({
					root,
					onFound: (_path, c) =>
						c.header("Cache-Control", "public, max-age=31536000, immutable"),
				}),
			)
			.use(serveStatic({ root }))
			.all("*", (c) => entry.fetch(c.req.raw))
	);
}

if (import.meta.main) {
	const { API_URL, PORT } = process.env;
	if (!API_URL) throw new Error("環境変数 API_URL がありません");
	const { fetch } = await createWebServer(`${import.meta.dirname}/dist`);
	const server = serve(
		{ fetch, hostname: "0.0.0.0", port: Number(PORT ?? 3000) },
		({ address, port }) => console.log(`http://${address}:${port}`),
	);
	// コンテナの最初のプロセスは、自分で受け取らないとSIGTERMで止まらない
	process.once("SIGTERM", () => server.close());
}
