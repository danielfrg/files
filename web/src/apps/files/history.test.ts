import { describe, expect, test } from "vitest";
import { asView, back, current, forward, isIn, isName, join, nameOf, nextOn, parent, parts, renamed, replace, start, trail, type History, visit } from "./history";

const at = (...paths: string[]) => paths.reduce<History>((history, path) => visit(history, path), { paths: ["/"], index: 0 });

describe("history", () => {
  test("goes back and forward, and stops at the ends", () => {
    const history = at("/a", "/a/b");
    expect(current(back(history))).toBe("/a");
    expect(current(forward(back(history)))).toBe("/a/b");
    expect(current(back(back(back(back(history)))))).toBe("/");
    expect(forward(history)).toEqual(history);
  });

  test("visiting after going back drops what was ahead", () => {
    const history = visit(back(at("/a", "/a/b")), "/c");
    expect(current(history)).toBe("/c");
    expect(forward(history)).toEqual(history);
    expect(current(back(history))).toBe("/a");
  });

  test("visiting the same folder adds nothing", () => {
    expect(visit(at("/a"), "/a")).toEqual(at("/a"));
  });

  test("it doesn't grow forever", () => {
    const many = at(...Array.from({ length: 300 }, (_, i) => `/${i}`));
    expect(many.paths.length).toBeLessThanOrEqual(100);
    expect(current(many)).toBe("/299");
  });
});

test("paths", () => {
  expect(parent("/a/b")).toBe("/a");
  expect(parent("/a")).toBe("/");
  expect(parent("/")).toBe("/");
  expect(join("/", "a #1%?")).toBe("/a #1%?");
  expect(join("/a", "b")).toBe("/a/b");
  expect(nameOf("/a/b c")).toBe("b c");
  expect(nameOf("/")).toBe("Files");
  expect(parts("/a/b")).toEqual([
    { name: "Files", path: "/" },
    { name: "a", path: "/a" },
    { name: "b", path: "/a/b" },
  ]);
});

test("what isn't a view starts at the top", () => {
  const view = { ...start("/a"), sort: "size", descending: true, view: "grid" };
  expect(asView(view)).toEqual(view);
  for (const old of [undefined, null, 7, {}, { history: { paths: [], index: 0 } }, { ...view, history: { paths: ["/a"], index: 4 } }, { ...view, sort: "color" }]) {
    expect(asView(old)).toEqual(start("/"));
  }
});

test("a folder with a new name is followed", () => {
  expect(renamed("/a/b", "/a", "/z")).toBe("/z/b");
  expect(renamed("/a", "/a", "/z")).toBe("/z");
  expect(renamed("/ab", "/a", "/z")).toBe("/ab");
  const history = at("/a", "/a/b", "/ab");
  expect(replace(history, "/a", "/z").paths).toEqual(["/", "/z", "/z/b", "/ab"]);
  expect(replace(history, "/none", "/z")).toBe(history);
});

test("what is in a folder", () => {
  expect(isIn("/a", "/a")).toBe(true);
  expect(isIn("/a/b", "/a")).toBe(true);
  expect(isIn("/ab", "/a")).toBe(false);
  expect(isIn("/a", "/")).toBe(true);
});

test("a name is one part of a path", () => {
  for (const name of ["", ".", "..", "a/b", "/"]) expect(isName(name)).toBe(false);
  for (const name of ["a", ".a", "...", "a b #1%?"]) expect(isName(name)).toBe(true);
});

test("the columns are the folders that lead to the open one, and what is chosen in it", () => {
  expect(trail("/")).toEqual(["/"]);
  expect(trail("/a/b")).toEqual(["/", "/a", "/a/b"]);
  expect(trail("/a/b", "c")).toEqual(["/", "/a", "/a/b", "/a/b/c"]);
  expect(trail("/", "a")).toEqual(["/", "/a"]);
});

test("the next one on the way is known by its name", () => {
  expect(nextOn("/", "/a/b")).toBe("a");
  expect(nextOn("/a", "/a/b/c")).toBe("b");
  expect(nextOn("/a/b", "/a/b")).toBe("");
  expect(nextOn("/a", "/ab/c")).toBe("");
  expect(nextOn("/a/b", "/a")).toBe("");
});

test("a window with columns is remembered", () => {
  const view = { ...start("/a"), view: "columns" as const };
  expect(asView(JSON.parse(JSON.stringify(view)))).toEqual(view);
});
