import { expect, test } from "vitest";
import { parseArgs } from "./args.ts";

test("--upper を付けない場合は大文字にしない", () => {
  expect(parseArgs(["Yuki", "Hi"])).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: false,
    lower: false,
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
    lower: false,
    repeat: 1,
  });
});

test("--upper だけの場合は名前と言葉を指定しない", () => {
  expect(parseArgs(["--upper"])).toEqual({
    name: undefined,
    greeting: undefined,
    upper: true,
    lower: false,
    repeat: 1,
  });
});

test("--repeat の回数を読み取る", () => {
  expect(parseArgs(["Yuki", "--repeat", "3"])).toEqual({
    name: "Yuki",
    greeting: undefined,
    upper: false,
    lower: false,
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
    lower: false,
    repeat: 3,
  });
});

test("--repeat は --upper と一緒に使える", () => {
  expect(parseArgs(["--upper", "Yuki", "--repeat", "2"])).toEqual({
    name: "Yuki",
    greeting: undefined,
    upper: true,
    lower: false,
    repeat: 2,
  });
});

test.each(["1", "10"])("回数の境界 %s を受け付ける", (value) => {
  expect(parseArgs(["--repeat", value]).repeat).toBe(Number(value));
});

test.each(["0", "11", "-1", "1.5", "abc", ""])(
  "回数が %j のときはエラーにする",
  (value) => {
    expect(() => parseArgs(["Yuki", "--repeat", value])).toThrow();
  },
);

test("回数がない場合はエラーにする", () => {
  expect(() => parseArgs(["Yuki", "--repeat"])).toThrow();
});

test.each([
  ["先頭", ["--lower", "Yuki", "Hi"]],
  ["途中", ["Yuki", "--lower", "Hi"]],
  ["末尾", ["Yuki", "Hi", "--lower"]],
])("--lower は%sに書いてもよい", (_position, args) => {
  expect(parseArgs(args)).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: false,
    lower: true,
    repeat: 1,
  });
});

test("--lower は --repeat と一緒に使える", () => {
  expect(parseArgs(["--lower", "Yuki", "--repeat", "2"])).toEqual({
    name: "Yuki",
    greeting: undefined,
    upper: false,
    lower: true,
    repeat: 2,
  });
});

test.each([
  ["--upper が先", ["--upper", "--lower"]],
  ["--lower が先", ["--lower", "Yuki", "--upper"]],
])(
  "--upper と --lower を一緒に指定するとエラーにする（%s）",
  (_label, args) => {
    expect(() => parseArgs(args)).toThrow();
  },
);
