import { expect, test, vi } from "vitest";

vi.mock("@tanstack/react-start/server-entry", () => ({
	createServerEntry: (entry: unknown) => entry,
	default: { fetch: async (request: Request) => request },
}));

const { default: server } = await import("./server.ts");

test("画面を作る処理には、決めたヘッダーだけが渡る", async () => {
	const request = new Request("http://localhost/memos?a=1", {
		method: "POST",
		headers: {
			accept: "text/html",
			cookie: "session=himitsu",
			authorization: "Bearer himitsu",
			"x-unknown": "himitsu",
		},
		body: "本文",
	});
	const passed = (await server.fetch(request)) as unknown as Request;

	expect([...passed.headers.keys()]).toEqual(["accept", "content-type"]);
	expect(passed.url).toBe(request.url);
	expect(passed.method).toBe("POST");
	expect(await passed.text()).toBe("本文");
});
