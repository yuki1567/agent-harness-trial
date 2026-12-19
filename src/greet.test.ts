import { expect, test } from "vitest";
import { greet } from "./greet.ts";

test("名前を含む挨拶を返す", () => {
  expect(greet("World")).toBe("Hello, World!");
});
