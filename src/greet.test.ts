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

test("20文字の名前は表示する", () => {
  expect(greet("a".repeat(20))).toBe(`Hello, ${"a".repeat(20)}!`);
});

test("前後の空白を除いて20文字なら表示する", () => {
  expect(greet(`  ${"a".repeat(20)}  `)).toBe(`Hello, ${"a".repeat(20)}!`);
});

test("21文字の名前はエラーにする", () => {
  expect(() => greet("a".repeat(21))).toThrow();
});

test("日本語は1文字を1文字と数える", () => {
  expect(greet("あ".repeat(20))).toBe(`Hello, ${"あ".repeat(20)}!`);
  expect(() => greet("あ".repeat(21))).toThrow();
});

test("2つのUTF-16単位でできた文字も1文字と数える", () => {
  expect(greet("𠮷".repeat(20))).toBe(`Hello, ${"𠮷".repeat(20)}!`);
  expect(() => greet("𠮷".repeat(21))).toThrow();
});

test("大文字を指定しても同じ基準で判定する", () => {
  expect(greet("a".repeat(20), undefined, true)).toBe(
    `Hello, ${"A".repeat(20)}!`,
  );
  expect(() => greet("a".repeat(21), undefined, true)).toThrow();
});

test("大文字にすると文字数が増える名前も、変換前の文字数で判定する", () => {
  expect(() => greet("ß".repeat(20), undefined, true)).not.toThrow();
});

test("言葉の前後の空白を取り除く", () => {
  expect(greet("Yuki", "  Hi  ")).toBe("Hi, Yuki!");
});

test("名前の途中の空白も1文字と数える", () => {
  expect(greet("abcdefghij klmnopqrs")).toBe("Hello, abcdefghij klmnopqrs!");
  expect(() => greet("abcdefghij klmnopqrst")).toThrow();
});

test("前後の空白を除いて21文字ならエラーにする", () => {
  expect(() => greet(`  ${"a".repeat(21)}  `)).toThrow();
});

test("日本語と英字が混ざっても1文字ずつ数える", () => {
  expect(greet(`${"あ".repeat(10)}${"a".repeat(10)}`)).toBe(
    `Hello, ${"あ".repeat(10)}${"a".repeat(10)}!`,
  );
  expect(() => greet(`${"あ".repeat(11)}${"a".repeat(10)}`)).toThrow();
});

test("UTF-8で21バイトになる日本語7文字は表示する", () => {
  expect(greet("あ".repeat(7))).toBe(`Hello, ${"あ".repeat(7)}!`);
});

test("長い文章はエラーにする", () => {
  expect(() => greet("a".repeat(150))).toThrow();
});
