import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { Hono } from "hono";
import { generateSpecs } from "hono-openapi";
import { createApp } from "./app.ts";
import type { Db } from "./db/client.ts";
import { tableNames } from "./db/schema.ts";
import { startTestDb } from "./db/testing.ts";

export const DOCS_DIR = join(import.meta.dirname, "../../../docs");

/** docs/ からの相対パスと、その中身 */
type Files = Record<string, string>;

type Schema = {
	$ref?: string;
	type?: string;
	format?: string;
	description?: string;
	enum?: unknown[];
	const?: unknown;
	anyOf?: Schema[];
	oneOf?: Schema[];
	items?: Schema;
	properties?: Record<string, Schema>;
	required?: string[];
	additionalProperties?: Schema | boolean;
	[key: string]: unknown;
};
type Schemas = Record<string, Schema>;

const cell = (value: string | null | undefined) =>
	(value ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");

const table = (head: string[], rows: (string | null | undefined)[][]) =>
	[head, head.map(() => "---"), ...rows]
		.map((row) => `| ${row.map(cell).join(" | ")} |`)
		.join("\n");

function typeText(schema: Schema): string {
	if (schema.$ref) return schema.$ref.split("/").at(-1) ?? schema.$ref;
	if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(" | ");
	if ("const" in schema) return JSON.stringify(schema.const);
	const choices = schema.anyOf ?? schema.oneOf;
	if (choices) return choices.map(typeText).join(" | ");
	if (schema.items) {
		const item = typeText(schema.items);
		return item.includes(" | ") ? `(${item})[]` : `${item}[]`;
	}
	if (schema.properties) {
		const fields = Object.entries(schema.properties).map(
			([name, field]) =>
				`${name}${schema.required?.includes(name) ? "" : "?"}: ${typeText(field)}`,
		);
		return `{ ${fields.join("; ")} }`;
	}
	if (typeof schema.additionalProperties === "object")
		return `Record<string, ${typeText(schema.additionalProperties)}>`;
	return schema.format ?? schema.type ?? JSON.stringify(schema);
}

function range(min: unknown, max: unknown, unit: string) {
	if (min !== undefined && max !== undefined)
		return min === max ? `${min}${unit}` : `${min}〜${max}${unit}`;
	if (min !== undefined) return `${min}${unit}以上`;
	if (max !== undefined) return `${max}${unit}以下`;
	return "";
}

function limits(schema: Schema): string {
	// 整数の型には、JSで扱える上限と下限が必ず付く
	const number = (key: string) =>
		Math.abs(Number(schema[key])) === Number.MAX_SAFE_INTEGER
			? undefined
			: schema[key];
	const each = schema.items ? limits(schema.items) : "";
	return [
		range(schema.minLength, schema.maxLength, "文字"),
		range(number("minimum"), number("maximum"), ""),
		"exclusiveMinimum" in schema && `${schema.exclusiveMinimum}より大きい`,
		"exclusiveMaximum" in schema && `${schema.exclusiveMaximum}より小さい`,
		"multipleOf" in schema && `${schema.multipleOf}の倍数`,
		range(schema.minItems, schema.maxItems, "件"),
		each && `1件ごとに${each}`,
		schema.pattern && !schema.format && `正規表現 ${schema.pattern}`,
		"default" in schema && `省略時は ${JSON.stringify(schema.default)}`,
		...(schema.anyOf ?? []).map(limits),
	]
		.filter(Boolean)
		.join("、");
}

/** 入れ子の項目も `user.name`、`items[].id` の形で1行ずつにする */
function fieldRows(
	schema: Schema,
	schemas: Schemas,
	prefix = "",
	seen: string[] = [],
): { name: string; required: boolean; field: Schema }[] {
	const name = schema.$ref && typeText(schema);
	if (name) {
		const target = schemas[name];
		return !target || seen.includes(name)
			? []
			: fieldRows(target, schemas, prefix, [...seen, name]);
	}
	if (schema.items)
		return fieldRows(schema.items, schemas, `${prefix}[]`, seen);
	const dot = prefix && `${prefix}.`;
	return Object.entries(schema.properties ?? {}).flatMap(([key, field]) => [
		{
			name: `${dot}${key}`,
			required: schema.required?.includes(key) ?? false,
			field,
		},
		...fieldRows(field, schemas, `${dot}${key}`, seen),
	]);
}

function fieldTable(schema: Schema, schemas: Schemas, withLimits: boolean) {
	const rows = fieldRows(schema, schemas);
	if (rows.length === 0) return `\`${typeText(schema)}\``;
	const isNested = (name: string) =>
		rows.some(
			(row) =>
				row.name.startsWith(`${name}.`) || row.name.startsWith(`${name}[`),
		);
	return table(
		["項目", "型", "必須", ...(withLimits ? ["バリデーション"] : []), "説明"],
		rows.map(({ name, required, field }) => [
			name,
			isNested(name) ? (field.items ? "object[]" : "object") : typeText(field),
			required ? "○" : "",
			...(withLimits ? [limits(field)] : []),
			field.description,
		]),
	);
}

const bodySchemas = (content: Record<string, { schema?: unknown }> = {}) =>
	Object.values(content).map(({ schema }) => schema as Schema);

export async function apiDocs(app: Hono): Promise<Files> {
	const { paths = {}, components } = await generateSpecs(app);
	const schemas = (components?.schemas ?? {}) as Schemas;
	const groups = Map.groupBy(
		Object.entries(paths),
		([path]) => path.replace(/^\/api\//, "/").split("/")[1] || "root",
	);
	const files: Files = {};

	for (const [group, items] of groups) {
		const blocks: string[] = [];
		for (const [path, item] of items) {
			for (const method of ["get", "post", "put", "patch", "delete"] as const) {
				const operation = item?.[method];
				if (!operation) continue;
				const endpoint = `${method.toUpperCase()} ${path}`;
				if (!operation.summary)
					throw new Error(
						`${endpoint} の summary に、APIの名前を書いてください`,
					);
				blocks.push(`## ${operation.summary}`, `\`${endpoint}\``);
				if (operation.description) blocks.push(operation.description);

				const request: string[] = [];
				const parameters = (operation.parameters ?? []).flatMap((p) =>
					"$ref" in p ? [] : [p],
				);
				for (const [place, list] of Map.groupBy(parameters, (p) => p.in)) {
					const schema: Schema = {
						properties: Object.fromEntries(
							list.map(({ name, schema, description }) => [
								name,
								{ ...(schema as Schema), ...(description && { description }) },
							]),
						),
						required: list.filter((p) => p.required).map((p) => p.name),
					};
					request.push(place, fieldTable(schema, schemas, true));
				}
				if (operation.requestBody && "content" in operation.requestBody) {
					for (const schema of bodySchemas(operation.requestBody.content))
						request.push("body", fieldTable(schema, schemas, true));
				}
				blocks.push("### リクエスト", ...(request.length ? request : ["なし"]));

				blocks.push("### レスポンス");
				const errors: string[][] = [];
				for (const [status, response] of Object.entries(
					operation.responses ?? {},
				)) {
					if ("$ref" in response) continue;
					// 書き忘れると、実際に返す形と違う既定の説明が入る
					if (response.description === "Validation Error")
						throw new Error(
							`${endpoint} の responses に、入力の誤り（400）を書いてください`,
						);
					const bodies = bodySchemas(response.content);
					if (Number(status) < 400) {
						blocks.push(
							`${status}：${response.description}`,
							...bodies.map((schema) => fieldTable(schema, schemas, false)),
						);
					} else {
						const text = bodies.map((schema) => `\`${typeText(schema)}\``);
						errors.push([status, response.description, text.join(" ")]);
					}
				}
				blocks.push(
					"### エラー",
					errors.length
						? table(["ステータス", "条件", "内容"], errors)
						: "なし",
				);
			}
		}
		files[`api/${group}.md`] = `${blocks.join("\n\n")}\n`;
	}
	return files;
}

const ruleText = (rule: string) =>
	rule
		.replace(/^PRIMARY KEY \([^)]*\)$/, "主キー")
		.replace(/^UNIQUE \([^)]*\)$/, "重複禁止")
		.replace(/^FOREIGN KEY \([^)]*\) REFERENCES /, "外部キー → ");

export async function databaseDocs(
	db: Db,
	names: Record<string, string>,
): Promise<Files> {
	const columns = await db.execute<{
		table: string;
		column: string;
		type: string;
		choices: string | null;
		nullable: string;
		default: string | null;
	}>(sql`
    select c.relname as "table", a.attname as "column",
      format_type(a.atttypid, a.atttypmod) as type,
      (select string_agg(enumlabel, ', ' order by enumsortorder) from pg_enum
        where enumtypid in (t.oid, t.typelem)) as choices,
      case when a.attnotnull then '' else '可' end as nullable,
      pg_get_expr(d.adbin, d.adrelid) as "default"
    from pg_class c
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    join pg_type t on t.oid = a.atttypid
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
    where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace
    order by c.relname, a.attnum`);
	// 1つの列だけの制約は、その列の行に書く
	const rules = await db.execute<{
		table: string;
		column: string | null;
		rule: string;
	}>(sql`
    select c.relname as "table", a.attname as "column",
      pg_get_constraintdef(r.oid) as rule
    from pg_constraint r
    join pg_class c on c.oid = r.conrelid
    left join pg_attribute a on a.attrelid = c.oid
      and cardinality(r.conkey) = 1 and a.attnum = r.conkey[1]
    where r.connamespace = 'public'::regnamespace and r.contype <> 'n'
    order by 1, array_position(array['p', 'f', 'u']::text[], r.contype::text), 3`);
	const indexes = await db.execute<{
		table: string;
		name: string;
		unique: boolean;
		definition: string;
	}>(sql`
    select c.relname as "table", i.relname as name, x.indisunique as unique,
      pg_get_indexdef(i.oid) as definition
    from pg_index x
    join pg_class i on i.oid = x.indexrelid
    join pg_class c on c.oid = x.indrelid
    where c.relnamespace = 'public'::regnamespace
      and not exists (select from pg_constraint
        where conindid = i.oid and conrelid = c.oid and contype in ('p', 'u', 'x'))
    order by 1, 2`);

	const files: Files = {};
	for (const [name, rows] of Map.groupBy(columns, (row) => row.table)) {
		const title = names[name];
		if (!title)
			throw new Error(
				`schema.ts の tableNames に、${name} の日本語名を書いてください`,
			);
		const ownRules = rules.filter((rule) => rule.table === name);
		const ownIndexes = indexes.filter((index) => index.table === name);
		const wide = ownRules.filter((rule) => !rule.column);
		const blocks = [
			`# ${title}`,
			table(
				["列", "型", "NULL", "既定値", "制約"],
				rows.map((row) => [
					row.column,
					row.choices ? `${row.type}（${row.choices}）` : row.type,
					row.nullable,
					row.default,
					ownRules
						.filter((rule) => rule.column === row.column)
						.map(({ rule }) => ruleText(rule))
						.join("、"),
				]),
			),
		];
		if (wide.length > 0)
			blocks.push(
				"## 複数の列にまたがる制約",
				wide.map(({ rule }) => `- \`${rule}\``).join("\n"),
			);
		blocks.push(
			"## INDEX",
			ownIndexes
				.map(
					({ name, unique, definition }) =>
						`- \`${name}\`：\`${definition.replace(/^.*? USING (btree )?/, "")}\`${unique ? "（重複禁止）" : ""}`,
				)
				.join("\n") || "なし",
		);
		files[`database/${name}.md`] = `${blocks.join("\n\n")}\n`;
	}
	return files;
}

export async function docs(): Promise<Files> {
	const { db, stop } = await startTestDb();
	try {
		return {
			...(await apiDocs(createApp(db))),
			...(await databaseDocs(db, tableNames)),
		};
	} finally {
		await stop();
	}
}

if (import.meta.main) {
	const files = await docs();
	for (const dir of ["api", "database"]) {
		rmSync(join(DOCS_DIR, dir), { recursive: true, force: true });
		mkdirSync(join(DOCS_DIR, dir));
	}
	for (const [path, text] of Object.entries(files)) {
		writeFileSync(join(DOCS_DIR, path), text);
	}
}
