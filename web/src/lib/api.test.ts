import { afterEach, expect, test, vi } from "vitest";
import { moveToTrash } from "./api";

afterEach(() => vi.unstubAllGlobals());

const paths = Array.from({ length: 250 }, (_, i) => `/${i}`);

test("many things are deleted in parts", async () => {
  const sizes: number[] = [];
  vi.stubGlobal("fetch", async (_url: string, options: RequestInit) => {
    const asked = (JSON.parse(String(options.body)) as { paths: string[] }).paths;
    sizes.push(asked.length);
    return Response.json({ done: asked.map((path) => ({ id: path.slice(1), path })), failed: [] });
  });
  const { done, failed } = await moveToTrash(paths);
  expect(sizes).toEqual([100, 100, 50]);
  expect(done).toHaveLength(250);
  expect(failed).toEqual([]);
});

test("when the server goes away in between, it is known what was deleted", async () => {
  let count = 0;
  vi.stubGlobal("fetch", async (_url: string, options: RequestInit) => {
    if (++count === 2) throw new TypeError("offline");
    const asked = (JSON.parse(String(options.body)) as { paths: string[] }).paths;
    return Response.json({ done: asked.map((path) => ({ id: "1", path })), failed: [] });
  });
  const { done, failed } = await moveToTrash(paths);
  expect(done).toHaveLength(100);
  expect(failed).toHaveLength(150);
  expect(failed[0]).toMatchObject({ path: "/100", code: "offline" });
  expect(count).toBe(2);
});
