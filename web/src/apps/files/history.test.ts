import { describe, expect, test } from "vitest";
import { asView, back, current, forward, join, type History, nameOf, parent, parts, start, visit } from "./history";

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
