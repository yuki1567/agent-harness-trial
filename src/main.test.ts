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

test("成功時は標準エラー出力に何も出さない", () => {
  const result = run(["Yuki", "--repeat", "3"]);
  expect(result.stderr).toBe("");
});

test.each([
  ["1", 1],
  ["10", 10],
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
  ["--upper と一緒の範囲外", ["Yuki", "--repeat", "11", "--upper"]],
])("回数が不正（%s）のときは表示せずエラーで終わる", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});

test("20文字の名前は --upper と --repeat でも表示する", () => {
  const result = run(["a".repeat(20), "--upper", "--repeat", "2"]);
  expect(result.stdout).toBe(`Hello, ${"A".repeat(20)}!\n`.repeat(2));
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

test.each([
  ["英数字", "a".repeat(21), []],
  ["日本語", "あ".repeat(21), []],
  ["--upper", "a".repeat(21), ["--upper"]],
  ["--repeat", "a".repeat(21), ["--repeat", "3"]],
  ["--upper と --repeat", "a".repeat(21), ["--upper", "--repeat", "3"]],
])(
  "名前が21文字（%s）のときは表示せずエラーで終わる",
  (_label, name, options) => {
    const result = run([name, ...options]);
    expect(result.stdout).toBe("");
    expect(result.stderr).not.toBe("");
    expect(result.status).toBe(1);
  },
);

test("--repeat を付けない場合は --upper でも1行だけ表示する", () => {
  expect(run(["Yuki", "Hi", "--upper"]).stdout).toBe("Hi, YUKI!\n");
});

test.each([
  ["英数字", "a".repeat(20), "Hello, " + "a".repeat(20) + "!\n"],
  ["日本語", "あ".repeat(20), "Hello, " + "あ".repeat(20) + "!\n"],
  ["前後に空白", `  ${"a".repeat(20)}  `, "Hello, " + "a".repeat(20) + "!\n"],
  ["日本語7文字", "あ".repeat(7), "Hello, " + "あ".repeat(7) + "!\n"],
])("名前が20文字以内（%s）のときは表示する", (_label, name, expected) => {
  const result = run([name]);
  expect(result.stdout).toBe(expected);
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

test.each([
  ["途中に空白", "abcdefghij klmnopqrst"],
  ["前後に空白", `  ${"a".repeat(21)}  `],
  ["日本語と英字", `${"あ".repeat(11)}${"a".repeat(10)}`],
  ["長い文章", "a".repeat(150)],
])("名前が21文字以上（%s）のときは表示せずエラーで終わる", (_label, name) => {
  const result = run([name]);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});

test.each([
  ["名前なし", []],
  ["空文字", [""]],
  ["空白だけ", ["   "]],
])("名前が%sのときはWorldで表示する", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("Hello, World!\n");
  expect(result.status).toBe(0);
});

test.each([
  ["--upper が先頭", ["--upper", "a".repeat(21)]],
  ["--repeat が先頭", ["--repeat", "3", "a".repeat(21)]],
])("オプションが名前の前（%s）でも21文字ならエラーにする", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("");
  expect(result.status).toBe(1);
});
