import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const memos = pgTable("memos", {
	id: uuid().primaryKey().defaultRandom(),
	body: text().notNull(),
	done: boolean().notNull().default(false),
	createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** 資料に載せる名前 */
export const tableNames = {
	memos: "メモ",
} as const;
