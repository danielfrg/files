import { expect, test } from "vitest";
import { add, arranged, endOf, foldersTexts, LASTS, tokenText } from "./rights";

test("folders are named by what may be done in them", () => {
  expect(foldersTexts([])).toEqual(["No folders"]);
  expect(foldersTexts([{ path: "/", write: false }])).toEqual(["Read only: All files"]);
  expect(
    foldersTexts([
      { path: "/shows/kept", write: false },
      { path: "/shows", write: true },
      { path: "/music", write: true },
    ]),
  ).toEqual(["Read and write: /music, /shows", "Read only: /shows/kept"]);
});

test("a folder comes after the one it is in", () => {
  const folders = ["/shows/kept/old", "/shows 2", "/shows", "/shows/kept"].map((path) => ({ path, write: false }));
  expect(arranged(folders).map(({ name, depth }) => [name, depth])).toEqual([
    ["/shows", 0],
    ["kept", 1],
    ["old", 2],
    ["/shows 2", 0],
  ]);
  expect(arranged([{ path: "/a/b", write: false }, { path: "/", write: true }]).map(({ name, depth }) => [name, depth])).toEqual([
    ["All files", 0],
    ["/a/b", 1],
  ]);
});

test("a folder is there only once", () => {
  const one = add([], "/shows");
  expect(one).toEqual([{ path: "/shows", write: false }]);
  expect(add(one, "/shows")).toBe(one);
  expect(add([{ path: "/", write: false }], "/shows")).toEqual([
    { path: "/", write: false },
    { path: "/shows", write: false },
  ]);
});

test("a token ends after the days that were chosen", () => {
  expect(LASTS.map(({ value }) => endOf(value, 1000))).toEqual([0, 1000 + 30 * 86_400_000, 1000 + 90 * 86_400_000, 1000 + 365 * 86_400_000]);
});

test("a token says when it was used and when it ends", () => {
  const token = { id: 1, name: "a", username: "ada", folders: [], created: 1, expires: 0, used: 0 };
  const day = Date.UTC(2026, 0, 15, 12);
  expect(tokenText(token, day)).toBe("Never used");
  expect(tokenText({ ...token, used: day }, day)).toBe("Used Jan 15, 2026");
  expect(tokenText({ ...token, expires: day + 86_400_000 }, day)).toBe("Never used, ends Jan 16, 2026");
  expect(tokenText({ ...token, used: day, expires: day }, day)).toBe("Ended Jan 15, 2026");
});
