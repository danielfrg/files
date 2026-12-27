import { expect, test } from "vitest";
import { parse, serialize } from "./saved";
import { open } from "./windows";

const app = { id: "files", name: "Files", size: { width: 800, height: 500 } };
const screen = { width: 1280, height: 720 };

test("what is saved comes back", () => {
  const windows = open(open([], app, { path: "/a" }, screen), app, { path: "/b" }, screen);
  expect(parse(serialize(windows), ["files"])).toEqual(windows);
});

test("nothing, broken text and old formats are no windows", () => {
  for (const text of [null, "", "{", "7", "null", "{}", '[{"id":"1"}]', '[null, 3, {"id":"1","app":"files","box":{"x":"left"}}]']) {
    expect(parse(text, ["files"])).toEqual([]);
  }
});

test("a window of an unknown app is dropped, and the others stay", () => {
  const windows = open(open([], app, 1, screen), { ...app, id: "gone" }, 2, screen);
  expect(parse(serialize(windows), ["files"]).map((window) => window.app)).toEqual(["files"]);
});
