import type { ValidationTargets } from "hono";
import { validator } from "hono-openapi";
import { z } from "zod";

export const errorSchema = z.object({ message: z.string() });

export const validate = <
	Target extends keyof ValidationTargets,
	Schema extends z.ZodType,
>(
	target: Target,
	schema: Schema,
) =>
	validator(target, schema, (result, c) => {
		if (!result.success) {
			const message = result.error[0]?.message ?? "入力が正しくありません";
			return c.json({ message }, 400);
		}
	});
