import { sql } from "drizzle-orm";
import { connect } from "../src/db/client.ts";
import { databaseEnv, loadEnv } from "../src/env.ts";

/** `DATABASE_URL` のデータベースがなければ作る */
const url = new URL(loadEnv(databaseEnv).DATABASE_URL);
const name = url.pathname.slice(1);
url.pathname = "postgres";

const admin = connect(url.href);
const found = await admin.execute(
	sql`select 1 from pg_database where datname = ${name}`,
);
if (found.length === 0) {
	await admin.execute(sql`create database ${sql.identifier(name)}`);
}
await admin.$client.end();
