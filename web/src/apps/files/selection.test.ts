import { expect, test } from "vitest";
import { all, choose, none } from "./selection";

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
