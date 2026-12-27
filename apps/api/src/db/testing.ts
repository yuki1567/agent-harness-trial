import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { loadEnv } from "../env.ts";
import { connect } from "./client.ts";
import { runMigrations } from "./migrate.ts";

const testEnv = z.object({
	TEST_DATABASE_URL: z
		.url({ protocol: /^postgres(ql)?$/ })
		.default("postgres://app@db:5432/postgres"),
});

/** 開発用のデータに触れないように、空のデータベースを作り、終わったら消す */
export async function startTestDb() {
	const url = new URL(loadEnv(testEnv).TEST_DATABASE_URL);
	const admin = connect(url.href);
	const name = `test_${randomUUID()}`;
	await admin.execute(sql`create database ${sql.identifier(name)}`);
	url.pathname = name;
	const db = connect(url.href);

	async function stop() {
		await db.$client.end();
		await admin.execute(sql`drop database ${sql.identifier(name)}`);
		await admin.$client.end();
	}
	try {
		await runMigrations(db);
	} catch (error) {
		await stop();
		throw error;
	}
	return { db, stop };
}
