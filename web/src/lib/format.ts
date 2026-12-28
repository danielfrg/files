import type { Entry } from "./types";

const UNITS = ["KB", "MB", "GB", "TB", "PB"];

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  let size = bytes / 1000;
  let unit = 0;
  // Compares what is shown: 999.95 would be 1000.0.
  while (Number(size.toFixed(1)) >= 1000 && unit < UNITS.length - 1) {
    size /= 1000;
    unit++;
  }
  return `${size.toFixed(1)} ${UNITS[unit]}`;
}

const numbers = new Intl.NumberFormat("en");
const dates = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export function formatCount(count: number): string {
  return `${numbers.format(count)} ${count === 1 ? "item" : "items"}`;
}

export function formatDate(milliseconds: number): string {
  return dates.format(milliseconds);
}

const days = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export function formatDay(milliseconds: number): string {
  return days.format(milliseconds);
}

export type FileType = "folder" | "link" | "file" | "image" | "video" | "audio" | "archive" | "code" | "text";

const TYPES: Partial<Record<FileType, string>> = {
  image: "avif bmp cr2 dng gif heic ico jpeg jpg nef png raw svg tif tiff webp",
  video: "avi m2ts m4v mkv mov mp4 mpeg mpg ts webm wmv",
  audio: "aac aiff alac flac m4a mp3 ogg opus wav wma",
  archive: "7z bz2 dmg gz iso rar tar tgz xz zip zst",
  code: "c cpp css go h html java js json jsx py rb rs sh sql svelte swift toml tsx xml yaml yml",
  text: "csv doc docx epub log md nfo odt pages pdf ppt pptx rtf srt txt xls xlsx",
};

const TYPE_OF = new Map(
  Object.entries(TYPES).flatMap(([type, extensions]) => extensions.split(" ").map((extension) => [extension, type as FileType])),
);

/** What the entry is, for people and for its icon. */
export function kindOf(entry: Pick<Entry, "name" | "kind">): { label: string; type: FileType } {
  if (entry.kind === "folder") return { label: "Folder", type: "folder" };
  if (entry.kind === "link") return { label: "Link", type: "link" };
  if (entry.kind === "other") return { label: "Other", type: "file" };
  const extension = /[^.]\.([a-z0-9]{1,8})$/i.exec(entry.name)?.[1];
  if (!extension) return { label: "File", type: "file" };
  return { label: extension.toUpperCase(), type: TYPE_OF.get(extension.toLowerCase()) ?? "file" };
}
