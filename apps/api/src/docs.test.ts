import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { DOCS_DIR, docs } from "./docs.ts";

test("docs/api と docs/database がコードと一致する", async () => {
	const saved = globSync("{api,database}/**/*.*", { cwd: DOCS_DIR });
	expect(
		Object.fromEntries(
			saved.map((path) => [path, readFileSync(join(DOCS_DIR, path), "utf8")]),
		),
		"一覧が古くなっています。pnpm docs:update で更新してください",
	).toEqual(await docs());
});
