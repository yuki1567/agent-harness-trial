import { spawn } from "node:child_process";
import type { AddressInfo } from "node:net";
import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createApp } from "./app.ts";
import { greet } from "./greet.ts";

const server = createApp();
let browser: Browser;
let page: Page;
let base: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await browser?.close();
  server.close();
});

async function submit(name: string, upper = false) {
  await page.goto(`${base}/`);
  await page.getByRole("textbox").fill(name);
  if (upper) {
    await page.getByLabel("大文字にする").check();
  }
  await page.getByRole("button", { name: "挨拶を作る" }).click();
  const result = page.locator("#result");
  await expect
    .poll(async () => (await result.textContent()) ?? "")
    .not.toBe("");
  return result;
}

test("名前を入力してボタンを押すと挨拶が表示される", async () => {
  const result = await submit("Yuki");
  expect(await result.textContent()).toBe("Hello, Yuki!");
});

test("大文字にするを選ぶとコマンドで大文字を指定したときと同じ文が表示される", async () => {
  const result = await submit("Yuki", true);
  expect(await result.textContent()).toBe("Hello, YUKI!");
  expect(await result.textContent()).toBe(greet("Yuki", undefined, true));
});

test.each(["", "   "])("名前が %j のときは入力を促す", async (name) => {
  const result = await submit(name);
  expect(await result.textContent()).toBe("名前を入力してください");
});

test("名前に記号を入れても文字のまま表示される", async () => {
  const result = await submit("<b>Yuki</b>");
  expect(await result.textContent()).toBe("Hello, <b>Yuki</b>!");
  expect(await result.locator("b").count()).toBe(0);
});

test("未知のパスは404を返す", async () => {
  const response = await fetch(`${base}/unknown`);
  expect(response.status).toBe(404);
});

test("server.ts はPORTで指定したポートで起動する", async () => {
  const port = 30000 + Math.floor(Math.random() * 10000);
  const child = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });
  try {
    let response: Response | undefined;
    for (let i = 0; i < 50 && !response; i++) {
      try {
        response = await fetch(`http://127.0.0.1:${port}/`);
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    expect(response?.status).toBe(200);
  } finally {
    child.kill();
  }
});
