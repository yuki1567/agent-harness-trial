import {
	createFileRoute,
	useHydrated,
	useRouter,
} from "@tanstack/react-router";
import { parseResponse } from "hono/client";
import { type SubmitEvent, useState } from "react";
import { newMemoSchema } from "shared";
import { api } from "../api.ts";

export const Route = createFileRoute("/")({
	loader: () => parseResponse(api.memos.$get()),
	component: Memos,
	errorComponent: () => <p role="alert">メモを読み込めませんでした</p>,
});

function Memos() {
	const memos = Route.useLoaderData();
	const router = useRouter();
	const hydrated = useHydrated();
	const [body, setBody] = useState("");
	const [error, setError] = useState("");

	async function addMemo(event: SubmitEvent) {
		event.preventDefault();
		const input = newMemoSchema.safeParse({ body });
		if (!input.success) {
			setError(input.error.issues[0]?.message ?? "入力が正しくありません");
			return;
		}
		try {
			await parseResponse(api.memos.$post({ json: input.data }));
		} catch {
			setError("メモを追加できませんでした");
			return;
		}
		setBody("");
		setError("");
		await router.invalidate();
	}

	async function changeDone(id: string, done: boolean) {
		try {
			await parseResponse(
				api.memos[":id"].$patch({ param: { id }, json: { done } }),
			);
		} catch {
			setError("メモの状態を変えられませんでした");
			return;
		}
		setError("");
		await router.invalidate();
	}

	return (
		<main>
			<h1>メモ</h1>
			<form onSubmit={addMemo}>
				{/* SSRでは、Reactが動き出す前の入力と送信が失われるため、それまで無効にする */}
				<fieldset disabled={!hydrated}>
					<label>
						メモ
						<input
							value={body}
							onChange={(event) => setBody(event.target.value)}
						/>
					</label>
					<button type="submit">追加</button>
				</fieldset>
			</form>
			{error && <p role="alert">{error}</p>}
			<ul>
				{memos.map((memo) => (
					<li key={memo.id}>
						<label>
							<input
								type="checkbox"
								checked={memo.done}
								disabled={!hydrated}
								onChange={(event) => changeDone(memo.id, event.target.checked)}
							/>
							{memo.body}
						</label>
					</li>
				))}
			</ul>
		</main>
	);
}
