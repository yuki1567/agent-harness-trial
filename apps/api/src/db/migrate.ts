import { migrate } from "drizzle-orm/postgres-js/migrator";
import { databaseEnv, loadEnv } from "../env.ts";
import { connect, type Db } from "./client.ts";

export async function runMigrations(db: Db) {
	await migrate(db, {
		migrationsFolder: `${import.meta.dirname}/../../drizzle`,
	});
}

if (import.meta.main) {
	const db = connect(loadEnv(databaseEnv).DATABASE_URL);
	await runMigrations(db);
	await db.$client.end();
}
