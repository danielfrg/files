import { expect, test } from "vitest";
import { asPlain, viewOf } from "./view";

test("what a browser can show is shown", () => {
  expect(viewOf("a.JPG")).toBe("image");
  expect(viewOf("clip.mov")).toBe("video");
  expect(viewOf("song.opus")).toBe("audio");
  expect(viewOf("bill.pdf")).toBe("pdf");
  for (const name of ["notes.md", "a.json", "movie.srt", "README", ".env", "Dockerfile", "nginx.conf", "a.html"]) expect(viewOf(name)).toBe("text");
});

test("anything else isn't", () => {
  for (const name of ["a.zip", "a.docx", "a.avi", "a.nef", "disk.iso", "a.epub", "something", "a.unknown"]) expect(viewOf(name)).toBeUndefined();
});

test("text is read, and what isn't text is not", () => {
  const bytes = (...all: number[]) => new Uint8Array(all);
  expect(asPlain(new TextEncoder().encode("é\n"), false)).toBe("é\n");
  expect(asPlain(bytes(), false)).toBe("");
  expect(asPlain(bytes(0x61, 0, 0x62), false)).toBeUndefined();
  // Old files that aren't UTF-8.
  expect(asPlain(bytes(0x63, 0x61, 0x66, 0xe9), false)).toBe("café");
  // The first part can end in the middle of a character.
  expect(asPlain(bytes(0x61, 0xc3), true)).toBe("a");
  // Notepad's UTF-16.
  expect(asPlain(bytes(0xff, 0xfe, 0x61, 0), false)).toBe("a");
});
