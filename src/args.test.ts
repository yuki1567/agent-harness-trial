import { expect, test } from "vitest";
import { parseArgs } from "./args.ts";

test("--upper を付けない場合は大文字にしない", () => {
  expect(parseArgs(["Yuki", "Hi"])).toEqual({
    name: "Yuki",
    greeting: "Hi",
    upper: false,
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
  });
});

test("--upper だけの場合は名前と言葉を指定しない", () => {
  expect(parseArgs(["--upper"])).toEqual({
    name: undefined,
    greeting: undefined,
    upper: true,
  });
});
