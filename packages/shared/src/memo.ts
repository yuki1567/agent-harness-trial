import { z } from "zod";

export const newMemoSchema = z.object({
	body: z
		.string()
		.trim()
		.min(1, "メモを入力してください")
		.max(200, "メモは200文字以内で入力してください"),
});

export const memoIdSchema = z.object({ id: z.uuid() });

export const memoStatusSchema = z.object({ done: z.boolean() });

export const memoSchema = z.object({
	id: z.uuid(),
	body: z.string(),
	done: z.boolean(),
	createdAt: z.iso.datetime(),
});

export type Memo = z.infer<typeof memoSchema>;
