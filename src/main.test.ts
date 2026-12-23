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

test.each([["0"], ["21"], ["abc"]])(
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

test("成功時は標準エラー出力に何も出さない", () => {
  const result = run(["Yuki", "--repeat", "3"]);
  expect(result.stderr).toBe("");
});

test.each([
  ["1", 1],
  ["10", 10],
  ["11", 11],
  ["15", 15],
  ["20", 20],
])("回数の境界 %s を受け付ける", (value, count) => {
  const result = run(["Yuki", "--repeat", value]);
  expect(result.stdout).toBe("Hello, Yuki!\n".repeat(count));
  expect(result.status).toBe(0);
});

test.each([
  ["名前の前", ["--repeat", "3", "Yuki", "Hi"]],
  ["名前と言葉の間", ["Yuki", "--repeat", "3", "Hi"]],
  ["名前と言葉の後", ["Yuki", "Hi", "--repeat", "3"]],
])("--repeat と回数は%sに書いてもよい", (_position, args) => {
  const result = run(args);
  expect(result.stdout).toBe("Hi, Yuki!\n".repeat(3));
  expect(result.status).toBe(0);
});

test.each([
  ["先頭", ["--upper", "--repeat", "3", "Yuki"]],
  ["途中", ["--repeat", "3", "--upper", "Yuki"]],
  ["末尾", ["--repeat", "3", "Yuki", "--upper"]],
])("--upper が%sでも --repeat と一緒に使える", (_position, args) => {
  const result = run(args);
  expect(result.stdout).toBe("Hello, YUKI!\n".repeat(3));
  expect(result.status).toBe(0);
});

test.each([
  ["負の数", ["Yuki", "--repeat", "-1"]],
  ["小数", ["Yuki", "--repeat", "2.5"]],
  ["空文字", ["Yuki", "--repeat", ""]],
  ["回数の位置に名前", ["--repeat", "Yuki"]],
  ["回数の位置に別のオプション", ["Yuki", "--repeat", "--upper"]],
  ["--upper と一緒の範囲外", ["Yuki", "--repeat", "21", "--upper"]],
])("回数が不正（%s）のときは表示せずエラーで終わる", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});

test("範囲外のときは上限20のメッセージを標準エラー出力に出す", () => {
  const result = run(["Yuki", "--repeat", "21"]);
  expect(result.stdout).toBe("");
  expect(result.stderr).toBe(
    "--repeat には1から20までの整数を指定してください\n",
  );
  expect(result.status).toBe(1);
});

test("--repeat を付けない場合は --upper でも1行だけ表示する", () => {
  expect(run(["Yuki", "Hi", "--upper"]).stdout).toBe("Hi, YUKI!\n");
});

test.each(["0", "100", "99999999999999999999", "1.5", "20.5", "abc"])(
  "回数が %s のときも上限20のメッセージを出して終了コード1で終わる",
  (value) => {
    const result = run(["Yuki", "--repeat", value]);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(
      "--repeat には1から20までの整数を指定してください\n",
    );
    expect(result.status).toBe(1);
  },
);
