import { expect, test } from "vitest";
import { formatCount, formatSize, kindOf } from "./format";

test("sizes go in steps of 1000", () => {
  const sizes = { 0: "0 B", 999: "999 B", 1000: "1.0 KB", 999_949: "999.9 KB", 999_950: "1.0 MB", 8_123_456_789: "8.1 GB", 6_100_000_000_000: "6.1 TB" };
  for (const [size, text] of Object.entries(sizes)) expect(formatSize(Number(size))).toBe(text);
});

test("counts", () => {
  expect(formatCount(0)).toBe("0 items");
  expect(formatCount(1)).toBe("1 item");
  expect(formatCount(10_000)).toBe("10,000 items");
});

test("kinds", () => {
  const kind = (name: string, kind: "file" | "folder" | "link" | "other" = "file") => kindOf({ name, kind });
  expect(kind("a.JPG")).toEqual({ label: "JPG", type: "image" });
  expect(kind("a.tar.gz")).toEqual({ label: "GZ", type: "archive" });
  expect(kind("report.pdf")).toEqual({ label: "PDF", type: "text" });
  expect(kind("Makefile")).toEqual({ label: "File", type: "file" });
  expect(kind(".profile")).toEqual({ label: "File", type: "file" });
  expect(kind("what.a very long one")).toEqual({ label: "File", type: "file" });
  expect(kind("photos.jpg", "folder")).toEqual({ label: "Folder", type: "folder" });
  expect(kind("x", "link")).toEqual({ label: "Link", type: "link" });
  expect(kind("x", "other")).toEqual({ label: "Other", type: "file" });
});
