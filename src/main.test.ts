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

test("--repeat を付けない場合は --upper でも1行だけ表示する", () => {
  expect(run(["Yuki", "Hi", "--upper"]).stdout).toBe("Hi, YUKI!\n");
});

test("20文字の名前は今まで通り表示する", () => {
  const name = "a".repeat(20);
  const result = run([name]);
  expect(result.stdout).toBe(`Hello, ${name}!\n`);
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

test("20文字の名前は --upper と --repeat でも表示する", () => {
  const result = run(["a".repeat(20), "--upper", "--repeat", "2"]);
  expect(result.stdout).toBe(`Hello, ${"A".repeat(20)}!\n`.repeat(2));
  expect(result.status).toBe(0);
});

test.each([
  ["英数字", ["a".repeat(21)]],
  ["日本語", ["あ".repeat(21)]],
  ["--upper", ["a".repeat(21), "--upper"]],
  ["--repeat", ["a".repeat(21), "--repeat", "3"]],
  ["--upper と --repeat", ["--upper", "--repeat", "3", "a".repeat(21)]],
])("名前が21文字（%s）のときは表示せずエラーで終わる", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});

test("日本語の名前は20文字まで表示する", () => {
  const name = "あ".repeat(20);
  const result = run([name]);
  expect(result.stdout).toBe(`Hello, ${name}!\n`);
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

test("英字と日本語が混ざった20文字の名前は表示する", () => {
  const name = `${"a".repeat(10)}${"あ".repeat(10)}`;
  const result = run([name]);
  expect(result.stdout).toBe(`Hello, ${name}!\n`);
  expect(result.status).toBe(0);
});

test("前後の空白を除いて20文字なら空白なしと同じ表示になる", () => {
  const name = "a".repeat(20);
  const result = run([`  ${name}  `]);
  expect(result.stdout).toBe(run([name]).stdout);
  expect(result.stdout).toBe(`Hello, ${name}!\n`);
  expect(result.status).toBe(0);
});

test.each([
  ["前後に空白がある21文字", [`  ${"a".repeat(21)}  `]],
  ["途中の空白を含めて21文字", [`${"a".repeat(10)} ${"a".repeat(10)}`]],
  ["英字と日本語が混ざった21文字", [`${"a".repeat(10)}${"あ".repeat(11)}`]],
  ["100文字の文章", ["a".repeat(100)]],
  ["日本語21文字と --upper", ["あ".repeat(21), "--upper"]],
  ["日本語21文字と --repeat", ["あ".repeat(21), "--repeat", "2"]],
  ["言葉を指定した21文字", ["a".repeat(21), "Hi", "--upper", "--repeat", "2"]],
])("名前が長すぎる（%s）ときは表示せずエラーで終わる", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toBe("");
  expect(result.status).toBe(1);
});
