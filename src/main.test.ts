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

test("3つ目の値で挨拶の末尾の記号を変える", () => {
  const result = run(["Yuki", "Hi", "?"]);
  expect(result.stdout).toBe("Hi, Yuki?\n");
  expect(result.status).toBe(0);
});

test("記号が空白だけの場合は!を使う", () => {
  expect(run(["Yuki", "Hi", "   "]).stdout).toBe("Hi, Yuki!\n");
});

test("記号の前後の空白を取り除く", () => {
  expect(run(["Yuki", "Hi", "  ?  "]).stdout).toBe("Hi, Yuki?\n");
});

test("記号は --repeat や --upper と一緒に使える", () => {
  expect(run(["Yuki", "Hi", "?", "--upper", "--repeat", "2"]).stdout).toBe(
    "Hi, YUKI?\n".repeat(2),
  );
});

test("--repeat を付けない場合は --upper でも1行だけ表示する", () => {
  expect(run(["Yuki", "Hi", "--upper"]).stdout).toBe("Hi, YUKI!\n");
});

test.each([
  ["記号を指定しない", ["Yuki", "Hi"]],
  ["半角空白1つ", ["Yuki", "Hi", " "]],
  ["半角空白だけ", ["Yuki", "Hi", "   "]],
  ["!を明示する", ["Yuki", "Hi", "!"]],
])("記号が%sの場合は!を使う", (_label, args) => {
  const result = run(args);
  expect(result.stdout).toBe("Hi, Yuki!\n");
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

test.each([
  ["前後", " ? "],
  ["前だけ", "  ?"],
  ["後ろだけ", "?  "],
])("記号の%sの空白を取り除く", (_label, suffix) => {
  const result = run(["Yuki", "Hi", suffix]);
  expect(result.stdout).toBe("Hi, Yuki?\n");
  expect(result.status).toBe(0);
});

test("?以外の記号も末尾に使える", () => {
  expect(run(["Yuki", "Hi", "."]).stdout).toBe("Hi, Yuki.\n");
});

test("記号を指定しても名前と挨拶はそのまま使う", () => {
  expect(run(["Taro", "Hello", "?"]).stdout).toBe("Hello, Taro?\n");
});
