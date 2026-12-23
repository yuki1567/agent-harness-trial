import { expect, test } from "vitest";
import { parseArgs } from "./args.ts";

test("--upper を付けない場合は大文字にしない", () => {
  expect(parseArgs(["Yuki", "Hi"])).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: false,
    repeat: 1,
  });
});

test.each([
  ["先頭", ["--upper", "Yuki", "Hi"]],
  ["途中", ["Yuki", "--upper", "Hi"]],
  ["末尾", ["Yuki", "Hi", "--upper"]],
])("--upper は%sに書いてもよい", (_position, args) => {
  expect(parseArgs(args)).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: true,
    repeat: 1,
  });
});

test("--upper だけの場合は名前と言葉を指定しない", () => {
  expect(parseArgs(["--upper"])).toEqual({
    name: undefined,
    greeting: undefined,
    upper: true,
    repeat: 1,
  });
});

test("--repeat の回数を読み取る", () => {
  expect(parseArgs(["Yuki", "--repeat", "3"])).toEqual({
    name: "Yuki",
    greeting: undefined,
    upper: false,
    repeat: 3,
  });
});

test.each([
  ["先頭", ["--repeat", "3", "Yuki", "Hi"]],
  ["途中", ["Yuki", "--repeat", "3", "Hi"]],
  ["末尾", ["Yuki", "Hi", "--repeat", "3"]],
])("--repeat と回数は%sに書いてもよい", (_position, args) => {
  expect(parseArgs(args)).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: false,
    repeat: 3,
  });
});

test("--repeat は --upper と一緒に使える", () => {
  expect(parseArgs(["--upper", "Yuki", "--repeat", "2"])).toEqual({
    name: "Yuki",
    greeting: undefined,
    upper: true,
    repeat: 2,
  });
});

test.each(["1", "10", "11", "19", "20"])(
  "回数の境界 %s を受け付ける",
  (value) => {
    expect(parseArgs(["--repeat", value]).repeat).toBe(Number(value));
  },
);

test.each(["0", "21", "100", "-1", "1.5", "abc", ""])(
  "回数が %j のときはエラーにする",
  (value) => {
    expect(() => parseArgs(["Yuki", "--repeat", value])).toThrow();
  },
);

test("範囲外のときのメッセージの上限は20", () => {
  expect(() => parseArgs(["--repeat", "21"])).toThrow(
    "--repeat には1から20までの整数を指定してください",
  );
});

test("回数がない場合はエラーにする", () => {
  expect(() => parseArgs(["Yuki", "--repeat"])).toThrow();
});
