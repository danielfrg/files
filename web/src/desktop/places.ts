// Which folders are on the desktop. No DOM in here.
import { join } from "../apps/files/history";
import type { Entry } from "../lib/types";

/** As many as there are before somebody chooses. */
const FIRST = 6;

/** What is on the desktop before somebody chooses: the first folders there are, without the hidden ones. */
export function firstFolders(entries: Entry[]): string[] {
  return entries
    .filter((entry) => entry.kind === "folder" && entry.openable && !entry.name.startsWith("."))
    .slice(0, FIRST)
    .map((entry) => join("/", entry.name));
}

/** With the one at `index` one place up (-1) or down (1). */
export function shift(folders: string[], index: number, by: -1 | 1): string[] {
  const other = folders[index + by];
  const one = folders[index];
  if (one === undefined || other === undefined) return folders;
  return folders.map((folder, i) => (i === index ? other : i === index + by ? one : folder));
}
