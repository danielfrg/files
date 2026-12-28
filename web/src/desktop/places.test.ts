import { expect, test } from "vitest";
import type { Entry } from "../lib/types";
import { firstFolders, shift } from "./places";

const entry = (name: string, kind: Entry["kind"] = "folder", openable = true): Entry => ({ name, kind, size: 0, modified: 0, openable });

test("the first folders are on the desktop, without the hidden ones", () => {
  const entries = [entry(".cache"), entry("locked", "folder", false), ..."abcdefgh".split("").map((name) => entry(name)), entry("x.txt", "file")];
  expect(firstFolders(entries)).toEqual(["/a", "/b", "/c", "/d", "/e", "/f"]);
  expect(firstFolders([entry("x.txt", "file")])).toEqual([]);
});

test("a folder changes places with the next one", () => {
  expect(shift(["/a", "/b", "/c"], 1, -1)).toEqual(["/b", "/a", "/c"]);
  expect(shift(["/a", "/b", "/c"], 1, 1)).toEqual(["/a", "/c", "/b"]);
  expect(shift(["/a", "/b"], 0, -1)).toEqual(["/a", "/b"]);
  expect(shift(["/a", "/b"], 1, 1)).toEqual(["/a", "/b"]);
});
