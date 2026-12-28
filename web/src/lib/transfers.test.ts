import { expect, test } from "vitest";
import type { Transfer } from "./types";
import { changesOf, detailOf, fractionOf, isActive, secondsLeft, titleOf } from "./transfers";

const base: Transfer = {
  id: 1,
  kind: "copy",
  status: "running",
  username: "ada",
  target: "/video",
  name: "film.mkv",
  count: 1,
  origin: "/downloads",
  planned: 1,
  total_files: 4,
  done_files: 1,
  total_bytes: 8_000_000_000,
  done_bytes: 2_000_000_000,
  failed: 0,
  skipped: 0,
  conflicts: 0,
  current: "film.mkv",
  created: 1,
  finished: 0,
};
const like = (changes: Partial<Transfer>): Transfer => ({ ...base, ...changes });

test("a title says what goes where", () => {
  expect(titleOf(base)).toBe("Copy film.mkv to video");
  expect(titleOf(like({ kind: "move", count: 1200 }))).toBe("Move 1,200 items to video");
  expect(titleOf(like({ target: "/" }))).toBe("Copy film.mkv to Files");
  expect(titleOf(like({ kind: "erase", count: 1, target: "", name: "" }))).toBe("Delete 1 item for good");
});

test("the detail says how far it is, or what is wrong", () => {
  expect(detailOf(base)).toBe("2.0 GB of 8.0 GB");
  expect(detailOf(base, 150)).toBe("2.0 GB of 8.0 GB, 3 minutes left");
  expect(detailOf(base, 40)).toBe("2.0 GB of 8.0 GB, less than a minute left");
  expect(detailOf(base, 7300)).toBe("2.0 GB of 8.0 GB, 2 hours left");
  expect(detailOf(like({ total_bytes: 0 }))).toBe("1 of 4 items");
  expect(detailOf(like({ planned: 0 }))).toBe("Getting ready");
  expect(detailOf(like({ status: "waiting" }))).toBe("Waiting");
  expect(detailOf(like({ status: "stopping" }))).toBe("Stopping");
  expect(detailOf(like({ status: "asking", conflicts: 1 }))).toBe("1 file already exists");
  expect(detailOf(like({ status: "asking", conflicts: 2 }))).toBe("2 files already exist");
  expect(detailOf(like({ status: "failed", failed: 2 }))).toBe("2 of 4 items failed");
  expect(detailOf(like({ status: "cancelled" }))).toBe("Cancelled");
  expect(detailOf(like({ status: "done", skipped: 3, finished: 1 }))).toMatch(/^Done, 3 skipped, /);
});

test("progress goes by size when something is copied, and by number when not", () => {
  expect(fractionOf(base)).toBe(0.25);
  expect(fractionOf(like({ total_bytes: 0, done_files: 2, skipped: 1 }))).toBe(0.75);
  expect(fractionOf(like({ planned: 0 }))).toBeUndefined();
  expect(fractionOf(like({ total_bytes: 0, total_files: 0 }))).toBeUndefined();
  // A file can have grown.
  expect(fractionOf(like({ done_bytes: 9_000_000_000 }))).toBe(1);
});

test("the time left goes by the last seconds", () => {
  const gb = 1_000_000_000;
  expect(secondsLeft(base, [])).toBeUndefined();
  expect(secondsLeft(base, [{ at: 0, bytes: 0 }, { at: 1000, bytes: gb }])).toBeUndefined();
  expect(secondsLeft(base, [{ at: 0, bytes: 0 }, { at: 4000, bytes: 2 * gb }])).toBe(12);
  expect(secondsLeft(base, [{ at: 0, bytes: gb }, { at: 4000, bytes: gb }])).toBeUndefined();
});

test("only those that go on are active", () => {
  const active = (["waiting", "running", "stopping", "asking", "done", "failed", "cancelled"] as const).filter((status) => isActive(like({ status })));
  expect(active).toEqual(["waiting", "running", "stopping", "asking"]);
});

test("windows hear of what was copied and moved", () => {
  // Nothing new.
  expect(changesOf([base], [base])).toEqual([]);
  expect(changesOf([base], [like({ done_bytes: 3_000_000_000 })])).toEqual([]);
  expect(changesOf([base], [like({ done_files: 2 })])).toEqual([{ folders: ["/video"], paths: ["/video"], trash: false }]);
  const moved = like({ kind: "move", status: "done" });
  expect(changesOf([like({ kind: "move" })], [moved])).toEqual([
    { folders: ["/video", "/downloads"], paths: ["/video", "/downloads"], trash: true },
  ]);
  expect(changesOf([like({ kind: "erase", target: "", origin: "" })], [like({ kind: "erase", target: "", origin: "", done_files: 2 })])).toEqual([
    { folders: [], paths: [], trash: true },
  ]);
  // One that was over before it was seen.
  expect(changesOf([], [like({ status: "done" })])).toHaveLength(1);
  expect(changesOf([moved], [moved])).toEqual([]);
});
