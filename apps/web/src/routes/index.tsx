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
	const [deletingIds, setDeletingIds] = useState<string[]>([]);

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

	async function deleteMemo(id: string) {
		if (deletingIds.includes(id)) return;
		setDeletingIds((ids) => [...ids, id]);
		try {
			const response = await api.memos[":id"].$delete({ param: { id } });
			if (!response.ok) throw new Error();
		} catch {
			setError("メモを削除できませんでした");
			setDeletingIds((ids) => ids.filter((x) => x !== id));
			return;
		}
		setError("");
		await router.invalidate();
		setDeletingIds((ids) => ids.filter((x) => x !== id));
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
						{memo.body}
						<button
							type="button"
							disabled={!hydrated || deletingIds.includes(memo.id)}
							onClick={() => deleteMemo(memo.id)}
						>
							削除
						</button>
					</li>
				))}
			</ul>
		</main>
	);
}
