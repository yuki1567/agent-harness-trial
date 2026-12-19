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
