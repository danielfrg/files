import { expect, test } from "vitest";
import { all, choose, follow, forMenu, none } from "./selection";

const list = (selection: { chosen: Set<number> }) => [...selection.chosen].sort((a, b) => a - b);

test("choosing one replaces what was chosen", () => {
  expect(list(choose(choose(none, 2), 5))).toEqual([5]);
});

test("toggling adds and takes away", () => {
  const two = choose(choose(none, 2), 5, { toggle: true });
  expect(list(two)).toEqual([2, 5]);
  expect(list(choose(two, 2, { toggle: true }))).toEqual([5]);
});

test("a range goes from where it started, in both directions", () => {
  const range = choose(choose(none, 4), 6, { range: true });
  expect(list(range)).toEqual([4, 5, 6]);
  expect(range.cursor).toBe(6);
  expect(list(choose(range, 2, { range: true }))).toEqual([2, 3, 4]);
});

test("a range without a start begins at the first one", () => {
  expect(list(choose(none, 2, { range: true }))).toEqual([0, 1, 2]);
});

test("all", () => {
  expect(list(all(none, 3))).toEqual([0, 1, 2]);
  expect(list(all(none, 0))).toEqual([]);
});

test("a menu is for what is chosen, or else for what it was opened on", () => {
  const some = choose(choose(none, 1), 3, { toggle: true });
  expect(forMenu(some, 3)).toBe(some);
  expect([...forMenu(some, 2).chosen]).toEqual([2]);
  expect(forMenu(some, undefined).chosen.size).toBe(0);
});

test("the same things stay chosen when others come and go", () => {
  const names = (text: string) => text.split("").map((name) => ({ name }));
  const some = choose(choose(none, 1), 3, { toggle: true });
  const moved = follow(some, names("abcd"), names("xabd"));
  expect([...moved.chosen]).toEqual([2, 3]);
  expect(moved.cursor).toBe(3);
  // The keyboard stays about where it was when that is gone.
  const gone = follow(choose(none, 3), names("abcd"), names("abc"));
  expect(gone.chosen.size).toBe(0);
  expect(gone.cursor).toBe(2);
  expect(follow(choose(none, 0), names("a"), []).cursor).toBe(-1);
});

test("what wasn't loaded yet stays chosen where it is", () => {
  const before = [{ name: "a" }, undefined, undefined];
  const after = [{ name: "a" }, { name: "b" }, { name: "c" }];
  expect([...follow(all(none, 3), before, after).chosen]).toEqual([0, 1, 2]);
});
