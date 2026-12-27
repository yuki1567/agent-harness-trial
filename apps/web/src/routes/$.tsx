import { createFileRoute, notFound } from "@tanstack/react-router";

// どのページにも一致しないURL。これがないと、SPAでビルド時に作った枠と表示が食い違う
export const Route = createFileRoute("/$")({
	loader: () => {
		throw notFound();
	},
	notFoundComponent: () => <p>ページが見つかりません</p>,
});
