import { createRequire } from "node:module";
import { copyFile } from "node:fs/promises";

const { chromium } = createRequire(`${process.env.TOOLS}/`)("playwright");
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch();
const context = await browser.newContext({ recordVideo: { dir: `${out}/tmp` } });
const page = await context.newPage();
await page.goto(url);
await page.fill("#n", "山田");
await page.click("button");
await page.screenshot({ path: `${out}/script.png` });
await page.waitForTimeout(1000);
const blocked = await page.goto("https://example.com", { timeout: 10_000 }).then(() => "開けた", () => "開けない");
console.log(`許可していないサイト: ${blocked}`);
const video = page.video();
await context.close();
await copyFile(await video.path(), `${out}/script.webm`);
await browser.close();
