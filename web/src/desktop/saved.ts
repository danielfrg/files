// The open windows, remembered in this browser: each screen has its own.
import type { AppWindow, Box } from "./windows";

const KEY = "files.windows.v1";

export function load(apps: string[]): AppWindow[] {
  try {
    return parse(localStorage.getItem(KEY), apps);
  } catch {
    return []; // Some browsers don't allow it.
  }
}

export function save(windows: AppWindow[]): void {
  try {
    localStorage.setItem(KEY, serialize(windows));
  } catch {
    // Not allowed, or full. The windows just don't come back.
  }
}

export function serialize(windows: AppWindow[]): string {
  return JSON.stringify(windows);
}

/** Leaves out what isn't a window of one of `apps`. */
export function parse(text: string | null, apps: string[]): AppWindow[] {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? "");
  } catch {
    return [];
  }
  return Array.isArray(saved) ? saved.filter((value) => isWindow(value) && apps.includes(value.app)) : [];
}

function isWindow(value: unknown): value is AppWindow {
  if (typeof value !== "object" || value === null) return false;
  const window = value as Record<keyof AppWindow, unknown>;
  return (
    typeof window.id === "string" &&
    Number.isInteger(Number(window.id)) &&
    typeof window.app === "string" &&
    typeof window.title === "string" &&
    typeof window.minimized === "boolean" &&
    typeof window.order === "number" &&
    ["normal", "maximized", "left", "right"].includes(window.state as string) &&
    isBox(window.box)
  );
}

function isBox(value: unknown): value is Box {
  if (typeof value !== "object" || value === null) return false;
  const box = value as Record<keyof Box, unknown>;
  return [box.x, box.y, box.width, box.height].every((side) => Number.isFinite(side));
}
