import { expect, test } from "vitest";
import { canGo } from "./carry";

test("things only go where that changes something", () => {
  const film = { folder: "/a", paths: ["/a/film"] };
  expect(canGo(film, "/b", false)).toBe(true);
  expect(canGo(film, "/a", false)).toBe(false);
  // A copy next to the original.
  expect(canGo(film, "/a", true)).toBe(true);
  const folder = { folder: "/", paths: ["/a", "/b"] };
  expect(canGo(folder, "/a", false)).toBe(false);
  expect(canGo(folder, "/b/c", true)).toBe(false);
  expect(canGo(folder, "/bc", false)).toBe(true);
});
