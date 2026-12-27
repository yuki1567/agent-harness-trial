import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

// 画面用サーバーは全員で共有されるので、利用者を示す情報（Cookieなど）を受け取らない。
// 知らないヘッダーで漏れないように、画面を作るのに要るものだけを残す
const ALLOWED_HEADERS = [
	"accept",
	"accept-language",
	"content-type",
	"host",
	"origin",
	"sec-fetch-site",
	"x-tsr-serverfn",
	"x-tss_shell",
] as const;

export default createServerEntry({
	fetch(request, options) {
		const headers = new Headers();
		for (const name of ALLOWED_HEADERS) {
			const value = request.headers.get(name);
			if (value !== null) headers.set(name, value);
		}
		const { url, method, body, signal } = request;
		return handler.fetch(
			// bodyを渡すときに要るduplexは、DOMの型にないので別に足す
			new Request(url, {
				method,
				headers,
				body,
				signal,
				...{ duplex: "half" },
			}),
			options,
		);
	},
});
