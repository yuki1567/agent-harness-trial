#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { globSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

async function freePort() {
	const server = createServer().listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	server.close();
	await once(server, "close");
	if (!address || typeof address === "string")
		throw new Error("空いているポートを決められません");
	return String(address.port);
}

/**
 * DockerのないGitHub Actionsで、空のDBを起動し、止める関数を返す。
 * 接続先が決まっているときと、PostgreSQLが入っていないときは、何もしない。
 * サンドボックスはコマンドごとにネットワークが分かれるため、DBを使うコマンドの中で呼ぶ
 */
export default async function startDb() {
	const bin = globSync("/usr/lib/postgresql/*/bin").sort().at(-1);
	if (process.env.TEST_DATABASE_URL || !bin) return async () => {};

	const dir = mkdtempSync(join(tmpdir(), "db-"));
	const data = join(dir, "data");
	const log = join(dir, "log");
	const port = await freePort();
	execFileSync(
		join(bin, "initdb"),
		["-D", data, "-U", "app", "-A", "trust", "-E", "UTF8", "--no-locale", "-N"],
		{ stdio: ["ignore", "ignore", "inherit"] },
	);
	const output = openSync(log, "w");
	const db = spawn(
		join(bin, "postgres"),
		["-D", data, "-p", port, "-h", "127.0.0.1", "-k", "", "-F"],
		{ stdio: ["ignore", output, output] },
	);
	const exited = once(db, "exit");

	const ready = () => {
		try {
			execFileSync(join(bin, "pg_isready"), ["-h", "127.0.0.1", "-p", port]);
			return true;
		} catch {
			return false;
		}
	};
	while (!ready()) {
		if (db.exitCode !== null)
			throw new Error(`DBを起動できません\n${readFileSync(log, "utf8")}`);
		await setTimeout(100);
	}
	const url = `postgres://app@127.0.0.1:${port}/postgres`;
	process.env.DATABASE_URL = url;
	process.env.TEST_DATABASE_URL = url;

	return async () => {
		// 接続が残っていても止める
		db.kill("SIGINT");
		await exited;
		rmSync(dir, { recursive: true, force: true });
	};
}

if (import.meta.main) {
	const [command, ...args] = process.argv.slice(2);
	if (!command) throw new Error("使い方: node scripts/with-db.mts <コマンド>");
	const stop = await startDb();
	const child = spawn(command, args, { stdio: "inherit" });
	for (const signal of ["SIGINT", "SIGTERM"] as const)
		process.on(signal, () => child.kill(signal));
	try {
		const [code] = await once(child, "exit");
		process.exitCode = code ?? 1;
	} finally {
		await stop();
	}
}
