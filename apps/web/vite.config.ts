import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// SSRにするときは、既定値を "false" に変える
const spa = (process.env.WEB_SPA ?? "true") === "true";

export default defineConfig(({ command }) => ({
	cacheDir: process.env.WEB_CACHE_DIR ?? "node_modules/.vite",
	// tanstackStartをreactより前に置かないと、ルートの生成が失敗する
	plugins: [tanstackStart({ spa: { enabled: spa } }), react()],
	// 本番のイメージに依存パッケージを入れずに済むように、サーバー側にもすべて含める。
	// 開発では、含めるとReactを読み込めない
	...(command === "build" && { ssr: { noExternal: true } }),
	server: {
		host: "0.0.0.0",
		strictPort: true,
		proxy: { "/api": process.env.API_URL ?? "http://127.0.0.1:3000" },
	},
}));
