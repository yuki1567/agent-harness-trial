import { spawn, spawnSync } from "node:child_process";
import {
	chmodSync,
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

let dir: string;
let script: string;

// 本物のAWS CLIの代わりに、引数を記録し、決めた値を返す
const FAKE_AWS = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require("node:fs");
const dir = require("node:path").dirname(__dirname);
const args = process.argv.slice(2);
appendFileSync(dir + "/calls", JSON.stringify(args) + "\\n");
const store = JSON.parse(readFileSync(dir + "/store.json", "utf8"));
if (store.error) { console.error(store.error); process.exit(254); }
const names = args.slice(args.indexOf("--names") + 1);
if (names.length > 10) process.exit(252);
console.log(JSON.stringify({
  Parameters: names.filter((n) => n in store).map((Name) => ({ Name, Value: store[Name] })),
  InvalidParameters: names.filter((n) => !(n in store)),
}));
`;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "with-env-"));
	mkdirSync(join(dir, "bin"));
	writeFileSync(join(dir, "bin/aws"), FAKE_AWS);
	chmodSync(join(dir, "bin/aws"), 0o755);
	cpSync(import.meta.dirname, join(dir, "scripts"), { recursive: true });
	writeFileSync(join(dir, "package.json"), '{ "name": "app" }');
	script = join(dir, "scripts/with-env.mts");
});
afterEach(() => rmSync(dir, { recursive: true }));

function setup(names: object, store: object) {
	writeFileSync(join(dir, "env.json"), JSON.stringify(names));
	writeFileSync(join(dir, "store.json"), JSON.stringify(store));
}
const env = (extra = {}) => ({
	PATH: `${join(dir, "bin")}:${process.env.PATH}`,
	...extra,
});
const run = (args: string[], extra = {}) =>
	spawnSync(process.execPath, [script, ...args], {
		encoding: "utf8",
		env: env(extra),
	});
const calls = () => readFileSync(join(dir, "calls"), "utf8");
const PRINT_ENV = ["--", "node", "-p", "JSON.stringify(process.env)"];

test("選んだサービスの値だけを、改行や記号もそのまま渡す", () => {
	const value = '1行目\n"2行目" $(id) `id` \\n =;';
	setup(
		{ api: ["TOKEN"], web: ["OTHER"] },
		{ "/app/development/api/TOKEN": value, "/app/development/web/OTHER": "x" },
	);
	const { stdout, status } = run(["development", "api", ...PRINT_ENV]);
	expect(status).toBe(0);
	expect(JSON.parse(stdout)).toMatchObject({ TOKEN: value });
	expect(JSON.parse(stdout)).not.toHaveProperty("OTHER");
	expect(calls()).not.toContain("OTHER");
});

test("クラウドの認証情報は渡さない", () => {
	setup({ api: ["TOKEN"] }, { "/app/test/api/TOKEN": "x" });
	const { stdout } = run(["test", "api", ...PRINT_ENV], {
		AWS_SESSION_TOKEN: "a",
		ACTIONS_ID_TOKEN_REQUEST_TOKEN: "b",
		KEEP: "c",
	});
	expect(JSON.parse(stdout)).toMatchObject({ KEEP: "c" });
	expect(stdout).not.toMatch(/AWS_|ACTIONS_ID_TOKEN/);
});

test("10件を超える値は分けて取る", () => {
	const names = Array.from({ length: 21 }, (_, i) => `KEY_${i}`);
	setup(
		{ api: names },
		Object.fromEntries(names.map((n) => [`/app/worktree/api/${n}`, n])),
	);
	const { stdout } = run(["worktree", "api", ...PRINT_ENV]);
	expect(JSON.parse(stdout)).toMatchObject({
		KEY_0: "KEY_0",
		KEY_20: "KEY_20",
	});
	expect(calls().trim().split("\n")).toHaveLength(3);
});

test("取る値がなければ、AWSにつながずに動く", () => {
	setup({ api: [] }, { error: "呼ばれないはず" });
	expect(run(["development", "api", "--", "echo", "ok"]).stdout).toBe("ok\n");
});

test.each([
	["SSMに値がない", { api: ["A", "B"] }, ["api"], {}, /値がありません: B/],
	[
		"サービス同士で重なる",
		{ api: ["A"], web: ["A"] },
		["api", "web"],
		{},
		/重なっています: A/,
	],
	[
		"今の環境と重なる",
		{ api: ["A"] },
		["api"],
		{ A: "1" },
		/重なっています: A/,
	],
	["一覧にないサービス", { api: ["A"] }, ["batch"], {}, /batch がありません/],
])("%sときは、コマンドを動かさない", (_, names, services, extra, message) => {
	setup(names, { "/app/development/api/A": "himitsu" });
	const result = run(["development", ...services, "--", "echo", "ran"], extra);
	expect(result.status).toBe(1);
	expect(result.stdout).toBe("");
	expect(result.stderr).toMatch(message);
	expect(result.stderr).not.toContain("himitsu");
});

test("AWS CLIのエラーを見せて止まる", () => {
	setup({ api: ["A"] }, { error: "AccessDeniedException" });
	const result = run(["development", "api", "--", "echo", "ran"]);
	expect(result.status).toBe(1);
	expect(result.stdout).toBe("");
	expect(result.stderr).toMatch(/AccessDeniedException[\s\S]*aws sso login/);
});

test("本番は選べない", () => {
	setup({ api: [] }, {});
	const result = run(["production", "api", "--", "echo", "ran"]);
	expect(result.status).toBe(1);
	expect(result.stdout).toBe("");
});

test("コマンドの終了コードをそのまま返す", () => {
	setup({ api: [] }, {});
	expect(run(["test", "api", "--", "sh", "-c", "exit 42"]).status).toBe(42);
});

test("シグナルがコマンドに届く", async () => {
	setup({ api: [] }, {});
	const code =
		'process.on("SIGTERM", () => process.exit(7)); setInterval(() => {}, 1000); console.log("ready")';
	const child = spawn(
		process.execPath,
		[script, "test", "api", "--", "node", "-e", code],
		{ env: env() },
	);
	child.stdout.once("data", () => child.kill("SIGTERM"));
	const status = await new Promise((resolve) => child.once("exit", resolve));
	expect(status).toBe(7);
});
