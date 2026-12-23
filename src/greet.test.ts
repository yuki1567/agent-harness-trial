import { expect, test } from "vitest";
import { greet } from "./greet.ts";

test("名前を含む挨拶を返す", () => {
  expect(greet("World")).toBe("Hello, World!");
  expect(greet("Yuki")).toBe("Hello, Yuki!");
});

test("名前を指定しない場合はWorldで挨拶する", () => {
  expect(greet()).toBe("Hello, World!");
});

test("空白だけの場合はWorldで挨拶する", () => {
  expect(greet("   ")).toBe("Hello, World!");
});

test("名前の前後の空白を取り除く", () => {
  expect(greet("  Yuki  ")).toBe("Hello, Yuki!");
});

test("指定した言葉で挨拶する", () => {
  expect(greet("Yuki", "Hi")).toBe("Hi, Yuki!");
});

test("言葉を指定しない場合はHelloで挨拶する", () => {
  expect(greet("Yuki")).toBe("Hello, Yuki!");
});

test("言葉が空白だけの場合はHelloで挨拶する", () => {
  expect(greet("Yuki", "   ")).toBe("Hello, Yuki!");
});

test("大文字を指定すると名前を大文字で表示する", () => {
  expect(greet("Yuki", undefined, true)).toBe("Hello, YUKI!");
});

test("大文字を指定しても空白は取り除かれ言葉はそのまま", () => {
  expect(greet("  Yuki  ", "Hi", true)).toBe("Hi, YUKI!");
});

test("大文字を指定して名前がない場合はWORLDになる", () => {
  expect(greet(undefined, undefined, true)).toBe("Hello, WORLD!");
});

test("言葉の前後の空白を取り除く", () => {
  expect(greet("Yuki", "  Hi  ")).toBe("Hi, Yuki!");
});

test("指定した記号で終わる", () => {
  expect(greet("Yuki", "Hi", false, "?")).toBe("Hi, Yuki?");
});

test("記号を指定しない場合は!で終わる", () => {
  expect(greet("Yuki", "Hi")).toBe("Hi, Yuki!");
});

test("記号が空白だけの場合は!で終わる", () => {
  expect(greet("Yuki", "Hi", false, "   ")).toBe("Hi, Yuki!");
});

test("記号の前後の空白を取り除く", () => {
  expect(greet("Yuki", "Hi", false, "  ?  ")).toBe("Hi, Yuki?");
});

test.each([
  ["?以外の記号", ".", "Hi, Yuki."],
  ["前だけの空白", " ?", "Hi, Yuki?"],
  ["後ろだけの空白", "? ", "Hi, Yuki?"],
])("記号: %s", (_label, mark, expected) => {
  expect(greet("Yuki", "Hi", false, mark)).toBe(expected);
});
