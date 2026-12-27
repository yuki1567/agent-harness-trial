import { z } from "zod";

export const databaseEnv = z.object({
	DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export const serverEnv = databaseEnv.extend({
	// SPAのとき、APIと一緒に配る画面の場所
	WEB_DIR: z.string().optional(),
	PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export function loadEnv<T extends z.ZodType>(
	schema: T,
	source: Record<string, string | undefined> = process.env,
): z.infer<T> {
	const result = schema.safeParse(source);
	if (result.success) return result.data;
	// 値が混ざらないように、変数名とエラーの種類だけを出す
	const problems = result.error.issues.map(
		({ path, code }) => `${path.join(".")}（${code}）`,
	);
	throw new Error(`環境変数が正しくありません: ${problems.join(", ")}`);
}
