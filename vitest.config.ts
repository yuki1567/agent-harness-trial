import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		globalSetup: "scripts/with-db.mts",
		include: ["{apps,packages}/*/src/**/*.test.ts", "scripts/*.test.mts"],
	},
});
