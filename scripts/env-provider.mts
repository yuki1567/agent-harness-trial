#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fetchValues } from "./ssm.mts";

const ENVIRONMENTS = ["development", "worktree"];

const readJson = (path: string) =>
	JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const send = (type: string, message: string) =>
	console.log(JSON.stringify({ type, message }));

function up(environment = "", service = "") {
	if (!process.env.COMPOSE_PROVIDER_MESSAGES?.includes("rawsetenv")) {
		throw new Error("Docker Composeを5.6.0以降に更新してください");
	}
	if (!ENVIRONMENTS.includes(environment)) {
		throw new Error(`環境は ${ENVIRONMENTS.join(" か ")} を指定してください`);
	}
	const names: string[] | undefined = readJson("../env.json")[service];
	if (!names) throw new Error(`env.json に ${service} がありません`);

	const app: string = readJson("../package.json").name;
	process.env.AWS_PROFILE ??= `${app}-dev`;
	const path = `/${app}/${environment}/${service}`;
	const values = fetchValues(path, names);
	const missing = names.filter((name) => !values[name]);
	if (missing.length > 0) {
		throw new Error(
			`SSMに値がありません: ${missing.map((name) => `${path}/${name}`).join(", ")}`,
		);
	}
	for (const name of names) send("rawsetenv", `${name}=${values[name]}`);
}

try {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: {
			"project-name": { type: "string" },
			environment: { type: "string" },
			service: { type: "string" },
		},
	});
	// Composeは down や metadata でも呼ぶ
	if (positionals[1] === "up") up(values.environment, values.service);
} catch (error) {
	send("error", (error as Error).message);
	process.exitCode = 1;
}
