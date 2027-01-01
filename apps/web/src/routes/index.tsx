import {
	createFileRoute,
	useHydrated,
	useRouter,
} from "@tanstack/react-router";
import { parseResponse } from "hono/client";
import { type SubmitEvent, useRef, useState } from "react";
import { type Memo, newMemoSchema } from "shared";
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
					<MemoItem key={memo.id} memo={memo} />
				))}
			</ul>
		</main>
	);
}

function MemoItem({ memo }: { memo: Memo }) {
	const router = useRouter();
	const hydrated = useHydrated();
	const [editing, setEditing] = useState(false);
	const [body, setBody] = useState(memo.body);
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);
	const savingRef = useRef(false);

	function startEdit() {
		setBody(memo.body);
		setError("");
		setEditing(true);
	}

	function cancel() {
		setEditing(false);
		setError("");
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (savingRef.current) return;
		const input = newMemoSchema.safeParse({ body });
		if (!input.success) {
			setError(input.error.issues[0]?.message ?? "入力が正しくありません");
			return;
		}
		savingRef.current = true;
		setSaving(true);
		try {
			await parseResponse(
				api.memos[":id"].$patch({
					param: { id: memo.id },
					json: input.data,
				}),
			);
			await router.invalidate();
		} catch {
			setError("メモを保存できませんでした");
			return;
		} finally {
			savingRef.current = false;
			setSaving(false);
		}
		setError("");
		setEditing(false);
	}

	if (!editing) {
		return (
			<li>
				<span style={{ overflowWrap: "anywhere" }}>{memo.body}</span>
				<button type="button" onClick={startEdit} disabled={!hydrated}>
					編集
				</button>
			</li>
		);
	}

	return (
		<li>
			<form onSubmit={save}>
				<fieldset disabled={saving}>
					<label>
						編集中のメモ
						<input
							value={body}
							onChange={(event) => setBody(event.target.value)}
						/>
					</label>
					<button type="submit">保存</button>
					<button type="button" onClick={cancel}>
						やめる
					</button>
				</fieldset>
			</form>
			{error && <p role="alert">{error}</p>}
		</li>
	);
}
