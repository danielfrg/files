// What users and tokens may do, in words.
import { formatDay } from "../../lib/format";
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

export function foldersText(folders: Grant[]): string {
  if (folders.length === 0) return "No folders";
  return folders.map(({ path, write }) => `${folderName(path)} (${write ? "read and write" : "read only"})`).join(", ");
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
