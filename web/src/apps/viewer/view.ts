// What the viewer can show, and how. The server decides what it sends as something else than plain bytes.
import { kindOf } from "../../lib/format";

export type Shown = "image" | "video" | "audio" | "pdf" | "text";

const EXTENSIONS: Record<Shown, string> = {
  image: "avif bmp gif heic heif ico jpeg jpg png svg webp",
  video: "m4v mkv mov mp4 ogv webm",
  audio: "aac flac m4a mp3 oga ogg opus wav",
  pdf: "pdf",
  text: "bash cfg conf csv env ini json5 jsonl log lua md nfo patch php properties sass scss srt tsv txt vtt zsh",
};

const SHOWN = new Map(Object.entries(EXTENSIONS).flatMap(([shown, all]) => all.split(" ").map((extension) => [extension, shown as Shown])));

/** Text files that have no extension. */
const NAMES = /^(\.[a-z_-]+|readme|license|copying|changelog|authors|dockerfile|makefile|justfile|gemfile|procfile)$/i;

/** How the file `name` is shown. Undefined when a browser can't. */
export function viewOf(name: string): Shown | undefined {
  const shown = SHOWN.get(/[^.]\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "");
  if (shown) return shown;
  return NAMES.test(name) || kindOf({ name, kind: "file" }).type === "code" ? "text" : undefined;
}

/** The text in `bytes`. Undefined when it is something else. `isPart` when there is more in the file. */
export function asPlain(bytes: Uint8Array, isPart: boolean): string | undefined {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes, { stream: isPart });
  if (bytes.includes(0)) return undefined;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes, { stream: isPart });
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
