import { randomUUID } from "node:crypto";
import { expect, test } from "./test.ts";

test("SSRのときだけ、サーバーがデータの入ったHTMLを返す", async ({ request }, {
	project,
}) => {
	const body = `HTMLに入るメモ ${randomUUID()}`;
	await request.post("/api/memos", { data: { body } });
	const html = await (await request.get("/")).text();
	expect(html.includes(body)).toBe(project.name !== "spa");
});
