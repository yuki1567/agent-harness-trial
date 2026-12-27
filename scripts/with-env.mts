import { readFileSync } from "node:fs";
import { fetchValues, isCredential } from "./ssm.mts";

// 本番の値はECSが渡すので、ここでは扱わない
const ENVIRONMENTS = ["development", "test", "worktree"];

const readJson = (path: string) =>
	JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

function loadValues(environment: string, services: string[]) {
	const app: string = readJson("../package.json").name;
	const namesByService: Record<string, string[]> = readJson("../env.json");
	const values: Record<string, string> = {};

	const requested = services.flatMap((service) => {
		const names = namesByService[service];
		if (!names) throw new Error(`env.json に ${service} がありません`);
		return names;
	});
	const conflicts = requested.filter(
		(name, i) => requested.indexOf(name) !== i || name in process.env,
	);
	if (conflicts.length > 0) {
		throw new Error(
			`環境変数の名前が、ほかのサービスか今の環境と重なっています: ${conflicts.join(", ")}`,
		);
	}

	for (const service of services) {
		const path = `/${app}/${environment}/${service}`;
		Object.assign(values, fetchValues(path, namesByService[service] ?? []));
	}
	const missing = requested.filter((name) => !values[name]);
	if (missing.length > 0) {
		throw new Error(`SSMに値がありません: ${missing.join(", ")}`);
	}
	return values;
}

function main(args: string[]) {
	const separator = args.indexOf("--");
	const [environment = "", ...services] = args.slice(0, separator);
	const command = args.slice(separator + 1);
	if (
		separator < 0 ||
		!ENVIRONMENTS.includes(environment) ||
		services.length === 0 ||
		command.length === 0
	) {
		throw new Error(
			`使い方: node scripts/with-env.mts <${ENVIRONMENTS.join("|")}> <サービス...> -- <コマンド...>`,
		);
	}

	const values = loadValues(environment, services);
	const inherited = Object.fromEntries(
		Object.entries(process.env).filter(([name]) => !isCredential(name)),
	);
	// 自分をコマンドに置き換えるので、終了コードとシグナルの中継が要らない。envはPATHからコマンドを探すために使う
	process.execve?.("/usr/bin/env", ["env", ...command], {
		...inherited,
		...values,
	});
}

try {
	main(process.argv.slice(2));
} catch (error) {
	console.error((error as Error).message);
	process.exitCode = 1;
}
