import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";

export type Db = ReturnType<typeof connect>;

export function connect(url: string) {
	return drizzle(url, { schema, casing: "snake_case" });
}
