import { spawnSync } from "node:child_process";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { findErrors } from "./apply-env.mts";

const before = { api: ["DATABASE_URL"], web: [] };
const after = { api: ["DATABASE_URL", "TOKEN"], web: [] };
const token = { service: "api", name: "TOKEN" };

test.each([
	["値", [{ ...token, kind: "value", value: "a" }]],
	["ランダム", [{ ...token, kind: "random" }]],
	["手動", [{ ...token, kind: "manual", note: "管理画面で発行" }]],
	[
		"元からある変数の変更",
		[
			{ ...token, kind: "random" },
			{ service: "api", name: "DATABASE_URL", kind: "value", value: "b" },
		],
	],
])("正しい一覧に誤りはない（%s）", (_, list) => {
	expect(findErrors(list, before, after)).toEqual([]);
});

test.each([
	["書き忘れ", [], "api/TOKEN: env.json に足したのに、一覧にない"],
	["配列でない", {}, "一覧は配列にする"],
	["空の項目", [null], "undefined/undefined: env.json にない"],
	[
		"知らない種類",
		[{ ...token, kind: "constructor" }],
		"api/TOKEN: kind は value、random、manual のどれかにする",
	],
	[
		"余分な項目",
		[{ ...token, kind: "random", value: "a" }],
		"api/TOKEN: 項目は service、name、kind だけにする",
	],
	[
		"改行のある値",
		[{ ...token, kind: "value", value: "a\nb" }],
		"api/TOKEN: value は、改行のない2000文字までの文字列にする",
	],
	[
		"env.json にない変数",
		[{ service: "../production/api", name: "TOKEN", kind: "random" }],
		"../production/api/TOKEN: env.json にない",
	],
	[
		"重なり",
		[
			{ ...token, kind: "random" },
			{ ...token, kind: "random" },
		],
		"api/TOKEN: 重なっている",
	],
])("誤りを見つける（%s）", (_, list, message) => {
	expect(findErrors(list, before, after)).toContain(message);
});

test("env.json の名前で、ほかの環境を指せない", () => {
	const env = { "../production/api": ["TOKEN"] };
	const list = [
		{ service: "../production/api", name: "TOKEN", kind: "random" },
	];
	expect(findErrors(list, before, env)).toEqual([
		"../production/api/TOKEN: env.json の名前が正しくない",
	]);
});

// 登録済みの値を STORE から返し、書き込みを calls に残す
const FAKE_AWS = `#!/usr/bin/env node
import { appendFileSync, readFileSync } from "node:fs";
const args = process.argv.slice(3);
const at = (key) => args[args.indexOf(key) + 1];
if (args[0] === "get-parameters") {
  const old = JSON.parse(process.env.STORE)[at("--names")];
  console.log(JSON.stringify({ Parameters: old ? [old] : [] }));
} else {
  const call = { name: at("--name"), type: at("--type"), overwrite: args.includes("--overwrite"), value: readFileSync(0, "utf8") };
  appendFileSync(process.env.CALLS, JSON.stringify(call) + "\\n");
  console.log("{}");
}
`;

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "apply-env-"));
	mkdirSync(join(dir, "bin"));
	writeFileSync(join(dir, "bin/package.json"), '{ "type": "module" }');
	writeFileSync(join(dir, "bin/aws"), FAKE_AWS);
	// gitのないコンテナでも動かす。コミットの代わりにフォルダを読む
	writeFileSync(join(dir, "bin/git"), '#!/bin/sh\ncat "$(echo "$2" | tr : /)"');
	for (const command of ["aws", "git"])
		chmodSync(join(dir, "bin", command), 0o755);
	for (const [name, env] of Object.entries({ before, after })) {
		mkdirSync(join(dir, name));
		writeFileSync(join(dir, name, "env.json"), JSON.stringify(env));
	}
	writeFileSync(join(dir, "package.json"), '{ "name": "my-app" }');
});
afterEach(() => rmSync(dir, { recursive: true }));

function apply(list: unknown, store = {}) {
	writeFileSync(join(dir, "list.json"), JSON.stringify(list));
	const calls = join(dir, "calls");
	const { status, stdout } = spawnSync(
		process.execPath,
		[
			join(import.meta.dirname, "./apply-env.mts"),
			...["apply", "list.json", "before", "after"],
		],
		{
			cwd: dir,
			encoding: "utf8",
			env: {
				PATH: `${join(dir, "bin")}:${process.env.PATH}`,
				STORE: JSON.stringify(store),
				CALLS: calls,
			},
		},
	);
	const written = existsSync(calls)
		? readFileSync(calls, "utf8")
				.trimEnd()
				.split("\n")
				.map((line) => JSON.parse(line))
		: [];
	return { status, stdout, written };
}

test("開発用の値として追加と更新をし、結果に値を書かない", () => {
	const { status, stdout, written } = apply(
		[
			{ ...token, kind: "random" },
			{ service: "api", name: "DATABASE_URL", kind: "value", value: "new-url" },
		],
		{
			"/my-app/development/api/DATABASE_URL": {
				Type: "SecureString",
				Version: 3,
			},
		},
	);
	expect(status).toBe(0);
	expect(stdout).toBe(
		"- 追加：`api/TOKEN`（ランダムな値）\n- 更新：`api/DATABASE_URL`（前の値は、SSMの履歴のバージョン3）\n",
	);
	expect(written).toEqual([
		{
			name: "/my-app/development/api/TOKEN",
			type: "SecureString",
			overwrite: false,
			value: expect.stringMatching(/^[\w-]{43}$/),
		},
		{
			name: "/my-app/development/api/DATABASE_URL",
			type: "SecureString",
			overwrite: true,
			value: "new-url",
		},
	]);
	expect(stdout).not.toContain(written[0].value);
});

test("登録済みのランダムな値は変えず、手動のものは知らせるだけにする", () => {
	const registered = { Type: "SecureString", Version: 1 };
	expect(
		apply([{ ...token, kind: "random" }], {
			"/my-app/development/api/TOKEN": registered,
		}),
	).toEqual({ status: 0, stdout: "- 登録済み：`api/TOKEN`\n", written: [] });
	expect(
		apply([{ ...token, kind: "manual", note: "管理画面で発行" }]),
	).toMatchObject({
		stdout: "- 手動で登録：`api/TOKEN`（管理画面で発行）\n",
		written: [],
	});
});

test("1つでも誤りがあれば、何も反映しない", () => {
	const { status, stdout, written } = apply([
		{ ...token, kind: "random" },
		{ service: "api", name: "OTHER", kind: "random" },
	]);
	expect(status).toBe(1);
	expect(stdout).toBe("- 誤り：api/OTHER: env.json にない\n");
	expect(written).toEqual([]);
});
