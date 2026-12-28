import { expect, test } from "vitest";
import { collect } from "./dropped";

const file = (name: string) => ({ name, isFile: true, file: (done: (file: File) => void) => done(new File([], name)) }) as unknown as FileSystemEntry;
/** Gives two at a time, as browsers give a hundred. */
const folder = (name: string, all: FileSystemEntry[]) =>
  ({ name, isFile: false, createReader: () => ({ readEntries: (done: (part: FileSystemEntry[]) => void) => done(all.splice(0, 2)) }) }) as unknown as FileSystemEntry;

test("a folder comes with all that is in it", async () => {
  const { files, folders } = await collect([
    file("a"),
    folder("trip", [file("1"), file("2"), file("3"), file(".DS_Store"), folder("day", [file("4")]), folder("empty", [])]),
  ]);
  expect(files.map(({ name, folder }) => `${folder}|${name}`)).toEqual(["|a", "trip|1", "trip|2", "trip|3", "trip/day|4"]);
  expect(folders).toEqual(["trip", "trip/day", "trip/empty"]);
});

test("names are written in one way", async () => {
  const { files } = await collect([file("cafe\u0301")]);
  expect(files[0]?.name).toBe("caf\u00e9");
});
