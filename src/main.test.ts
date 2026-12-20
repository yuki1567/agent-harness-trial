import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

function run(args: string[]) {
  return spawnSync(process.execPath, ["src/main.ts", ...args], {
    encoding: "utf8",
  });
}

test("--repeat の回数だけ挨拶を表示する", () => {
  const result = run(["Yuki", "--repeat", "3"]);
  expect(result.stdout).toBe("Hello, Yuki!\n".repeat(3));
  expect(result.status).toBe(0);
});

test("--repeat を付けない場合は1行だけ表示する", () => {
  expect(run(["Yuki", "Hi"]).stdout).toBe("Hi, Yuki!\n");
  expect(run([]).stdout).toBe("Hello, World!\n");
});

test("--repeat は --upper と一緒に使える", () => {
  expect(run(["Yuki", "--repeat", "2", "--upper"]).stdout).toBe(
    "Hello, YUKI!\n".repeat(2),
  );
});

test.each([["0"], ["11"], ["abc"]])(
  "回数が %s のときは表示せずエラーで終わる",
  (value) => {
    const result = run(["Yuki", "--repeat", value]);
    expect(result.stdout).toBe("");
    expect(result.stderr).not.toBe("");
    expect(result.status).toBe(1);
  },
);

test("回数がない場合は表示せずエラーで終わる", () => {
  const result = run(["Yuki", "--repeat"]);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});
