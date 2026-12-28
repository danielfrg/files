import { afterEach, expect, test, vi } from "vitest";
import { ApiError } from "../lib/api";
import { listen } from "../lib/changes";
import type { Server } from "../lib/upload";
import { Uploads } from "./uploads.svelte";

const file = (name: string, size = 1) => new File([new Uint8Array(size)], name);
const item = (name: string, folder = "") => ({ file: file(name), name, folder });

/** `taken` are paths that are there. */
function server(taken: string[] = [], wrong: (path: string) => Error | undefined = () => undefined) {
  const made: string[] = [];
  const folders: string[] = [];
  let count = 0;
  const open = new Map<string, string>();
  const api: Server & { createFolder: (path: string) => Promise<string> } = {
    create: async ({ folder, name, choice }) => {
      const path = `${folder}/${name}`;
      const error = wrong(path);
      if (error) throw error;
      if (taken.includes(path) && choice === "fail") throw new ApiError("exists", "");
      open.set(`u${++count}`, taken.includes(path) ? `${path} ${choice}` : path);
      return `u${count}`;
    },
    send: async () => {},
    finish: async (id) => {
      made.push(open.get(id) ?? "");
      return "";
    },
    cancel: async () => {},
    createFolder: async (path) => {
      if (taken.includes(path)) throw new ApiError("exists", "");
      folders.push(path);
      return path;
    },
  };
  return { made, folders, uploads: new Uploads(api, []) };
}

const ended = (uploads: Uploads, status: string) => vi.waitFor(() => expect(uploads.all.at(-1)?.status).toBe(status));

afterEach(() => vi.restoreAllMocks());

test("files and folders arrive where they were dropped", async () => {
  const { uploads, made, folders } = server(["/to/trip"]);
  const heard: string[] = [];
  const stop = listen(({ folders }) => heard.push(...folders));
  uploads.start({ files: [item("a.jpg", "trip/day 1"), item("b.jpg")], folders: ["trip", "trip/day 1"] }, "/to");
  await ended(uploads, "done");
  stop();
  expect(folders).toEqual(["/to/trip/day 1"]);
  expect(made.toSorted()).toEqual(["/to/b.jpg", "/to/trip/day 1/a.jpg"]);
  expect(uploads.all[0]).toMatchObject({ kind: "upload", name: "trip", count: 2, total_files: 2, done_files: 2, total_bytes: 2, done_bytes: 2 });
  expect(heard).toContain("/to");
  expect(heard).toContain("/to/trip/day 1");
});

test("a name that is taken is asked about, and the others go on", async () => {
  const { uploads, made } = server(["/to/a", "/to/b", "/to/c"]);
  uploads.start({ files: ["a", "b", "c", "d"].map((name) => item(name)), folders: [] }, "/to");
  await ended(uploads, "asking");
  expect(made).toEqual(["/to/d"]);
  const id = uploads.all[0]?.id;
  expect(uploads.asking).toBe(id);
  expect(uploads.question).toMatchObject({ name: "a", folder: "/to", others: 2 });
  uploads.answer("skip", false);
  expect(uploads.question).toMatchObject({ name: "b", others: 1 });
  uploads.answer("replace", true);
  await ended(uploads, "done");
  expect(uploads.question).toBeUndefined();
  expect(made).toEqual(["/to/d", "/to/b replace", "/to/c replace"]);
  expect(uploads.all[0]).toMatchObject({ skipped: 1, done_files: 3 });
});

test("a question that was closed waits in the list", async () => {
  const { uploads } = server(["/to/a"]);
  uploads.start({ files: [item("a")], folders: [] }, "/to");
  await vi.waitFor(() => expect(uploads.question).toBeDefined());
  uploads.asking = undefined;
  await ended(uploads, "asking");
  expect(uploads.question).toBeUndefined();
});

test("what failed can be tried again", async () => {
  let isBroken = true;
  const { uploads, made } = server([], (path) => (isBroken && path === "/to/a" ? new ApiError("full", "The disk is full") : undefined));
  uploads.start({ files: [item("a"), item("b")], folders: [] }, "/to");
  await ended(uploads, "failed");
  const id = uploads.all[0]?.id ?? 0;
  expect(uploads.all[0]).toMatchObject({ failed: 1, done_files: 1 });
  expect(uploads.problems(id)).toMatchObject([{ target: "/to/a", detail: "The disk is full" }]);
  isBroken = false;
  uploads.retry(id);
  await ended(uploads, "done");
  expect(made).toEqual(["/to/b", "/to/a"]);
});

test("without a server the rest isn't tried one by one", async () => {
  const asked: string[] = [];
  const { uploads } = server([], (path) => (asked.push(path), new ApiError("offline", "The server doesn't answer")));
  uploads.start({ files: Array.from({ length: 50 }, (_, i) => item(`${i}`)), folders: [] }, "/to");
  await ended(uploads, "failed");
  expect(uploads.all[0]?.failed).toBe(50);
  expect(asked.length).toBeLessThan(10);
});

test("cancelled uploads stay cancelled, and can be cleared", async () => {
  const { uploads, made } = server(["/to/a"]);
  uploads.start({ files: [item("a")], folders: [] }, "/to");
  await ended(uploads, "asking");
  uploads.cancel(uploads.all[0]?.id ?? 0);
  expect(uploads.all[0]?.status).toBe("cancelled");
  expect(uploads.question).toBeUndefined();
  uploads.clear();
  expect(uploads.all).toEqual([]);
  expect(made).toEqual([]);
});

test("folders with nothing in them are made too", async () => {
  const { uploads, folders } = server();
  uploads.start({ files: [], folders: ["empty"] }, "/to");
  await ended(uploads, "done");
  expect(folders).toEqual(["/to/empty"]);
});
