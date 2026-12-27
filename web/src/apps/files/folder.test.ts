import { expect, test, vi } from "vitest";
import { ApiError, type ListOptions } from "../../lib/api";
import type { Listing } from "../../lib/types";
import { Folder } from "./folder.svelte";

type Asked = { path: string; offset: number; answer: (listing: Listing) => void; fail: (error: Error) => void };

/** A server that answers when the test says so. */
function server() {
  const asked: Asked[] = [];
  const list = (path: string, options: ListOptions = {}) =>
    new Promise<Listing>((answer, fail) => asked.push({ path, offset: options.offset ?? 0, answer, fail }));
  return { asked, folder: new Folder(list) };
}

function listing(path: string, offset: number, count: number, total = count): Listing {
  const entries = Array.from({ length: count }, (_, i) => ({ name: `${path} ${offset + i}`, kind: "file" as const, size: 1, modified: 0, openable: true }));
  return { path, entries, total };
}

const settle = () => vi.waitFor(() => Promise.resolve());

test("answers for a folder that was left are ignored", async () => {
  const { asked, folder } = server();
  folder.open("/slow", "name", false);
  folder.open("/fast", "name", false);
  asked[1]?.answer(listing("/fast", 0, 2));
  await settle();
  asked[0]?.answer(listing("/slow", 0, 5));
  await settle();
  expect(folder.entries.map((entry) => entry?.name)).toEqual(["/fast 0", "/fast 1"]);
  expect(folder.status).toBe("ready");
});

test("errors of a folder that was left are ignored too", async () => {
  const { asked, folder } = server();
  folder.open("/slow", "name", false);
  folder.open("/fast", "name", false);
  asked[0]?.fail(new ApiError("not_found", ""));
  await settle();
  expect(folder.status).toBe("loading");
});

test("the rest is asked for in parts, once each", async () => {
  const { asked, folder } = server();
  folder.open("/big", "name", false);
  asked[0]?.answer(listing("/big", 0, 500, 1700));
  await settle();
  expect(folder.entries.length).toBe(1700);
  folder.need(0, 30);
  expect(asked.length).toBe(1);
  folder.need(980, 1010);
  folder.need(990, 1020);
  expect(asked.map(({ offset }) => offset)).toEqual([0, 500, 1000]);
  asked[2]?.answer(listing("/big", 1000, 500, 1700));
  await settle();
  expect(folder.entries[1000]?.name).toBe("/big 1000");
  expect(folder.entries[999]).toBeUndefined();
});

test("a part that failed can be asked for again", async () => {
  const { asked, folder } = server();
  folder.open("/big", "name", false);
  asked[0]?.answer(listing("/big", 0, 500, 900));
  await settle();
  folder.need(600, 610);
  asked[1]?.fail(new ApiError("offline", ""));
  await settle();
  expect(folder.status).toBe("ready");
  folder.need(600, 610);
  expect(asked.length).toBe(3);
});

test("refreshing keeps what there is until the answer, and an error replaces it", async () => {
  const { asked, folder } = server();
  folder.open("/a", "name", false);
  asked[0]?.answer(listing("/a", 0, 3));
  await settle();
  folder.refresh();
  expect(folder.entries.length).toBe(3);
  expect(folder.status).toBe("ready");
  asked[1]?.fail(new ApiError("not_found", "It isn't there"));
  await settle();
  expect(folder.status).toBe("failed");
  expect(folder.problem?.code).toBe("not_found");
  expect(folder.entries).toEqual([]);
});
