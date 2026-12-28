// What users and tokens may do, in words.
import { formatDay } from "../../lib/format";
import { isIn } from "../files/history";
import type { Grant, Token } from "../../lib/types";

export const LASTS = [
  { value: "0", label: "Never" },
  { value: "30", label: "In 30 days" },
  { value: "90", label: "In 90 days" },
  { value: "365", label: "In a year" },
];

/** In milliseconds since 1970, and 0 for never. */
export function endOf(days: string, now: number): number {
  return days === "0" ? 0 : now + Number(days) * 86_400_000;
}

export function folderName(path: string): string {
  return path === "/" ? "All files" : path;
}

/** A line for what can be written, and one for what can only be read. */
export function foldersTexts(folders: Grant[]): string[] {
  if (folders.length === 0) return ["No folders"];
  const names = (write: boolean) => arranged(folders).flatMap((folder) => (folder.write === write ? folderName(folder.path) : [])).join(", ");
  return [
    ["Read and write", names(true)],
    ["Read only", names(false)],
  ].flatMap(([right, all]) => (all ? `${right}: ${all}` : []));
}

/** Each folder after the one it is in, whose rule it changes. `depth` says how many it is in, and `name` how it is called there. */
export function arranged(folders: Grant[]): (Grant & { name: string; depth: number })[] {
  const key = (path: string) => (path === "/" ? "" : path.replaceAll("/", "\0"));
  return [...folders]
    .sort((a, b) => (key(a.path) < key(b.path) ? -1 : 1))
    .map((folder) => {
      const around = folders.filter((other) => other.path !== folder.path && isIn(folder.path, other.path)).map((other) => other.path);
      const closest = around.reduce((best, path) => (path.length > best.length ? path : best), "");
      const name = closest && closest !== "/" ? folder.path.slice(closest.length + 1) : folderName(folder.path);
      return { ...folder, name, depth: around.length };
    });
}

/** With `path`, which can only be read at first. */
export function add(folders: Grant[], path: string): Grant[] {
  return folders.some((folder) => folder.path === path) ? folders : [...folders, { path, write: false }];
}

export function tokenText({ used, expires }: Token, now: number): string {
  if (expires !== 0 && expires <= now) return `Ended ${formatDay(expires)}`;
  const usedText = used === 0 ? "Never used" : `Used ${formatDay(used)}`;
  return expires === 0 ? usedText : `${usedText}, ends ${formatDay(expires)}`;
}
