import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { createApp } from "./app.ts";
import { connect } from "./db/client.ts";
import { loadEnv, serverEnv } from "./env.ts";
import { webFiles } from "./web-files.ts";

const env = loadEnv(serverEnv);
const db = connect(env.DATABASE_URL);
const app = new Hono().route("/", createApp(db));
if (env.WEB_DIR) app.route("/", webFiles(env.WEB_DIR));

const server = serve(
	{
		fetch: app.fetch,
		hostname: "0.0.0.0",
		port: env.PORT,
	},
	({ address, port }) => console.log(`http://${address}:${port}`),
);

// コンテナの最初のプロセスは、自分で受け取らないとSIGTERMで止まらない
process.once("SIGTERM", () => server.close(() => db.$client.end()));
