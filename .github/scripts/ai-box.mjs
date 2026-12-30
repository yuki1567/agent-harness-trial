// AIのコマンドを、作業用のコンテナの中だけで動かす道具（MCPサーバー）
import { execFile } from "node:child_process";
import { createInterface } from "node:readline";

const SECONDS = 600;
const LIMIT = 20_000;
const tool = {
	name: "run",
	description: `作業用のコンテナの、リポジトリのルートで、bashのコマンドを動かす。終了コードと出力を返す。${SECONDS}秒で止まる。コンテナは動き続けるので、サーバーなどは「コマンド > ファイル 2>&1 &」で動かしたままにできる`,
	inputSchema: {
		type: "object",
		properties: { command: { type: "string" } },
		required: ["command"],
	},
};

const run = (command) =>
	new Promise((done) => {
		const args = ["exec", "ai-box", "timeout", "-k", "5", `${SECONDS}`, "bash", "-c", command];
		execFile("docker", args, { maxBuffer: 100_000_000 }, (error, stdout, stderr) => {
			const text = stdout + stderr;
			const half = LIMIT / 2;
			const shown = text.length > LIMIT ? `${text.slice(0, half)}\n（途中を省略）\n${text.slice(-half)}` : text;
			done({ content: [{ type: "text", text: `終了コード: ${error ? error.code : 0}\n${shown}` }] });
		});
	});

async function answer(method, params) {
	if (method === "initialize")
		return { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "box", version: "1" } };
	if (method === "ping") return {};
	if (method === "tools/list") return { tools: [tool] };
	if (method === "tools/call" && params.name === tool.name && typeof params.arguments?.command === "string")
		return run(params.arguments.command);
}

for await (const line of createInterface({ input: process.stdin })) {
	const { id, method, params } = JSON.parse(line);
	if (id === undefined) continue;
	answer(method, params).then((result) => {
		const body = result ? { result } : { error: { code: -32601, message: "対応していません" } };
		process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, ...body })}\n`);
	});
}
