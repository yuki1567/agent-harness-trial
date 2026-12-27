import { createIsomorphicFn } from "@tanstack/react-start";
import type { AppType } from "api/app";
import { hc } from "hono/client";

const apiFetch = createIsomorphicFn()
	.server((path: RequestInfo | URL, init?: RequestInit) => {
		const { API_URL } = process.env;
		if (!API_URL) throw new Error("環境変数 API_URL がありません");
		return fetch(new URL(String(path), API_URL), init);
	})
	.client((path: RequestInfo | URL, init?: RequestInit) => fetch(path, init));

export const { api } = hc<AppType>("/", { fetch: apiFetch });
