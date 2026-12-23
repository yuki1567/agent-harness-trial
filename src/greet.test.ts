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

test("小文字を指定すると名前を小文字で表示し言葉はそのまま", () => {
  expect(greet("YuKI", "Hi", false, true)).toBe("Hi, yuki!");
});

test("小文字を指定しても空白は取り除かれる", () => {
  expect(greet("  YUKI  ", undefined, false, true)).toBe("Hello, yuki!");
});

test("小文字を指定して名前がない場合はworldになる", () => {
  expect(greet(undefined, undefined, false, true)).toBe("Hello, world!");
});
