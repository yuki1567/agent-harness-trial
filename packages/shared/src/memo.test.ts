import { expect, test } from "vitest";
import { newMemoSchema } from "./memo.ts";

test("前後の空白を取り除く", () => {
	expect(newMemoSchema.parse({ body: " 牛乳 " })).toEqual({ body: "牛乳" });
});

test("200文字までを受け付ける", () => {
	expect(newMemoSchema.safeParse({ body: "あ".repeat(200) }).success).toBe(
		true,
	);
	expect(newMemoSchema.safeParse({ body: "あ".repeat(201) }).success).toBe(
		false,
	);
});
