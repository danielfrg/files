import { expect, test } from "vitest";
import { ApiError } from "./api";
import { PART, sendFile, type Server } from "./upload";

/** Keeps what it gets. `wrong` can make a call fail: before it does something, or after. */
function server(wrong: (call: string) => Error | undefined = () => undefined, after: (call: string) => Error | undefined = () => undefined) {
  const calls: string[] = [];
  const step = <T>(call: string, answer: T): Promise<T> => {
    calls.push(call);
    const error = wrong(call) ?? after(call);
    return error ? Promise.reject(error) : Promise.resolve(answer);
  };
  const api: Server = {
    create: ({ folder, name, size, choice }) => step(`create ${folder} ${name} ${size} ${choice}`, "u1"),
    send: (id, offset, bytes) => step(`send ${id} ${offset} ${bytes.byteLength}`, undefined),
    finish: (id) => step(`finish ${id}`, "/to/a"),
    cancel: (id) => step(`cancel ${id}`, undefined),
  };
  return { calls, api };
}

const file = (size: number) => new File([new Uint8Array(size)], "a", { lastModified: 5 });
const offline = () => new ApiError("offline", "");
const go = (api: Server, size: number, options: Partial<Parameters<typeof sendFile>[3]> = {}) =>
  sendFile(api, file(size), { folder: "/to", name: "a", choice: "fail" }, { signal: new AbortController().signal, onsent: () => {}, delays: [0, 0], ...options });

test("a file is sent in parts, and gets its name at the end", async () => {
  const { calls, api } = server();
  const sent: number[] = [];
  expect(await go(api, PART + 3, { onsent: (bytes) => sent.push(bytes) })).toBe("/to/a");
  expect(calls).toEqual([`create /to a ${PART + 3} fail`, `send u1 0 ${PART}`, `send u1 ${PART} 3`, "finish u1"]);
  expect(sent).toEqual([PART, PART + 3]);
});

test("an empty file has no parts", async () => {
  const { calls, api } = server();
  await go(api, 0);
  expect(calls).toEqual(["create /to a 0 fail", "finish u1"]);
});

test("a server that is away for a moment is asked again", async () => {
  let times = 0;
  const { calls, api } = server((call) => (call.startsWith("send") && times++ < 2 ? offline() : undefined));
  await go(api, 3);
  expect(calls).toEqual(["create /to a 3 fail", "send u1 0 3", "send u1 0 3", "send u1 0 3", "finish u1"]);
});

test("a server that stays away is not asked for ever", async () => {
  const { calls, api } = server((call) => (call.startsWith("send") ? offline() : undefined));
  await expect(go(api, 3)).rejects.toMatchObject({ code: "offline" });
  expect(calls.filter((call) => call.startsWith("send"))).toHaveLength(3);
  expect(calls.at(-1)).toBe("cancel u1");
});

test("when the last answer got lost, the file is there", async () => {
  let times = 0;
  const { api } = server((call) => (call.startsWith("finish") ? (times++ === 0 ? offline() : new ApiError("not_found", "")) : undefined));
  expect(await go(api, 3)).toBeUndefined();
});

test("what the server refuses isn't sent again", async () => {
  const { calls, api } = server((call) => (call.startsWith("send") ? new ApiError("full", "The disk is full") : undefined));
  await expect(go(api, 3)).rejects.toMatchObject({ code: "full" });
  expect(calls).toEqual(["create /to a 3 fail", "send u1 0 3", "cancel u1"]);
});

test("cancelling stops it and cleans up", async () => {
  const stop = new AbortController();
  const { calls, api } = server();
  await expect(go(api, 2 * PART, { signal: stop.signal, onsent: () => stop.abort() })).rejects.toThrow();
  expect(calls).toEqual([`create /to a ${2 * PART} fail`, `send u1 0 ${PART}`, "cancel u1"]);
});

test("a file that can't be read any more says so", async () => {
  const { api } = server();
  const gone = file(3);
  gone.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException("", "NotFoundError")) }) as unknown as Blob;
  const sending = sendFile(api, gone, { folder: "/to", name: "a", choice: "fail" }, { signal: new AbortController().signal, onsent: () => {}, delays: [] });
  await expect(sending).rejects.toMatchObject({ code: "unreadable" });
});
