import { spawnSync } from "node:child_process";

// get-parametersが1回に受け付ける数の上限
const MAX_NAMES = 10;

export const isCredential = (name: string) =>
	/^(AWS_|ACTIONS_ID_TOKEN_REQUEST_)/.test(name);

type Response = { Parameters: { Name: string; Value: string }[] };

export function fetchValues(path: string, names: string[]) {
	const values: Record<string, string> = {};
	for (let i = 0; i < names.length; i += MAX_NAMES) {
		const chunk = names.slice(i, i + MAX_NAMES);
		const { error, status, stderr, stdout } = spawnSync(
			"aws",
			[
				...["ssm", "get-parameters", "--with-decryption", "--output", "json"],
				...["--names", ...chunk.map((name) => `${path}/${name}`)],
			],
			{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
		);
		if (error) throw new Error(`AWS CLIを起動できません（${error.message}）`);
		if (status !== 0) {
			const { AWS_PROFILE } = process.env;
			const profile = AWS_PROFILE ? ` --profile ${AWS_PROFILE}` : "";
			throw new Error(
				`SSMから取得できません: ${stderr.trim()}\n認証の期限切れなら aws sso login${profile} を実行します`,
			);
		}
		for (const { Name, Value } of (JSON.parse(stdout) as Response).Parameters) {
			values[Name.slice(path.length + 1)] = Value;
		}
	}
	return values;
}
