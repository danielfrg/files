import { expect, test } from "vitest";
import { reasons } from "./notices";

const failed = (detail: string) => ({ id: "", path: "", code: "", detail });

test("each reason is said once", () => {
  expect(reasons([failed("It isn't there"), failed("It isn't there")])).toBe("It isn't there");
  expect(reasons([failed("It isn't there"), failed("It is on another disk"), failed("It isn't there")])).toBe(
    "It isn't there. It is on another disk",
  );
});
