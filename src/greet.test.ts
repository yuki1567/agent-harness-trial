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

test("名前の中で続いた半角の空白を1つにまとめる", () => {
  expect(greet("Yuki   Tanaka")).toBe("Hello, Yuki Tanaka!");
  expect(greet("  Yuki   Tanaka  ")).toBe("Hello, Yuki Tanaka!");
});

test("空白が続いていない名前はそのまま表示する", () => {
  expect(greet("Yuki Tanaka")).toBe("Hello, Yuki Tanaka!");
});

test("大文字を指定しても続いた空白を1つにまとめる", () => {
  expect(greet("Yuki   Tanaka", undefined, true)).toBe("Hello, YUKI TANAKA!");
});

test.each([
  ["空白2つ", "Yuki  Tanaka", "Hello, Yuki Tanaka!"],
  ["続く箇所が複数", "A  B   C", "Hello, A B C!"],
  ["空白なし", "Yuki", "Hello, Yuki!"],
])("名前の空白の境界（%s）", (_label, name, expected) => {
  expect(greet(name)).toBe(expected);
});

test.each([
  ["空白2つ", "Yuki  Tanaka"],
  ["空白3つ", "Yuki   Tanaka"],
  ["空白1つ", "Yuki Tanaka"],
])("大文字を指定した名前の空白（%s）は同じ表示になる", (_label, name) => {
  expect(greet(name, undefined, true)).toBe("Hello, YUKI TANAKA!");
});
