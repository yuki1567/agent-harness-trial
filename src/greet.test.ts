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

test("言葉の前後の空白を取り除く", () => {
  expect(greet("Yuki", "  Hi  ")).toBe("Hi, Yuki!");
});

test("指定した記号で終える", () => {
  expect(greet("Yuki", "Hi", "?")).toBe("Hi, Yuki?");
});

test("記号を指定しない場合は!で終える", () => {
  expect(greet("Yuki", "Hi")).toBe("Hi, Yuki!");
});

test("記号が空白だけの場合は!で終える", () => {
  expect(greet("Yuki", "Hi", "   ")).toBe("Hi, Yuki!");
});

test("記号の前後の空白を取り除く", () => {
  expect(greet("Yuki", "Hi", "  ?  ")).toBe("Hi, Yuki?");
});
