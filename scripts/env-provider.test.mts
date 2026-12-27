import { spawnSync } from "node:child_process";
import {
	chmodSync,
	cpSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

let dir: string;

// 本物のAWS CLIの代わりに、決めた値を返す
const FAKE_AWS = `#!/usr/bin/env node
const store = JSON.parse(process.env.STORE);
if (store.error) { console.error(store.error); process.exit(255); }
const names = process.argv.slice(process.argv.indexOf("--names") + 1);
console.log(JSON.stringify({
  Parameters: names.filter((n) => n in store).map((Name) => ({ Name, Value: store[Name] })),
}));
`;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "env-provider-"));
	mkdirSync(join(dir, "bin"));
	writeFileSync(join(dir, "bin/aws"), FAKE_AWS);
	chmodSync(join(dir, "bin/aws"), 0o755);
	cpSync(import.meta.dirname, join(dir, "scripts"), { recursive: true });
	writeFileSync(join(dir, "package.json"), '{ "name": "app" }');
	writeFileSync(join(dir, "env.json"), '{ "api": ["A", "B"], "web": ["C"] }');
});
afterEach(() => rmSync(dir, { recursive: true }));

function run(command: string, store: object, environment = "development") {
	const args = ["compose", "--project-name=x", command];
	if (command !== "metadata") {
		args.push(`--environment=${environment}`, "--service=api", "api-env");
	}
	const { status, stdout } = spawnSync(
		join(dir, "scripts/env-provider.mts"),
		args,
		{
			encoding: "utf8",
			env: {
				PATH: `${join(dir, "bin")}:${process.env.PATH}`,
				STORE: JSON.stringify(store),
				COMPOSE_PROVIDER_MESSAGES: "error,info,setenv,rawsetenv",
			},
		},
	);
	const messages = stdout.split("\n").filter(Boolean);
	return { status, messages: messages.map((line) => JSON.parse(line)) };
}

test("選んだサービスの値だけを、改行や記号もそのままComposeに渡す", () => {
	const value = '1行目\n"2行目" $(id) $HOME =';
	const store = {
		"/app/worktree/api/A": value,
		"/app/worktree/api/B": "b",
		"/app/worktree/web/C": "c",
	};
	expect(run("up", store, "worktree")).toEqual({
		status: 0,
		messages: [
			{ type: "rawsetenv", message: `A=${value}` },
			{ type: "rawsetenv", message: "B=b" },
		],
	});
});

test.each([
	[
		"値がない",
		{ "/app/development/api/A": "himitsu" },
		"development",
		/\/app\/development\/api\/B$/,
	],
	[
		"AWS CLIが失敗した",
		{ error: "Token has expired" },
		"development",
		/Token has expired[\s\S]*aws sso login --profile app-dev /,
	],
	["本番を指定した", {}, "production", /development か worktree/],
])("%sときは、値を渡さず理由だけを返す", (_, store, environment, reason) => {
	const { status, messages } = run("up", store, environment);
	expect(status).toBe(1);
	expect(messages).toEqual([
		{ type: "error", message: expect.stringMatching(reason) },
	]);
	expect(JSON.stringify(messages)).not.toContain("himitsu");
});

test.each(["down", "metadata"])("%s では、AWSにつながない", (command) => {
	expect(run(command, { error: "呼ばれないはず" })).toEqual({
		status: 0,
		messages: [],
	});
});
