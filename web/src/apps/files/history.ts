// Where a Files window is, and where it has been.
import type { Sort } from "../../lib/types";

export type History = { paths: string[]; index: number };

/** What a window remembers. */
export type View = {
  history: History;
  sort: Sort;
  descending: boolean;
  view: "list" | "grid" | "columns";
  /** The name of what is chosen when the window opens. */
  wanted?: string;
};

const MOST = 100;

export function start(path: string): View {
  return { history: { paths: [path], index: 0 }, sort: "name", descending: false, view: "list" };
}

export function current(history: History): string {
  return history.paths[history.index] ?? "/";
}

export function visit(history: History, path: string): History {
  if (path === current(history)) return history;
  const paths = [...history.paths.slice(0, history.index + 1), path].slice(-MOST);
  return { paths, index: paths.length - 1 };
}

export function back(history: History): History {
  return { ...history, index: Math.max(0, history.index - 1) };
}

export function forward(history: History): History {
  return { ...history, index: Math.min(history.paths.length - 1, history.index + 1) };
}

export function parent(path: string): string {
  return path.slice(0, path.lastIndexOf("/")) || "/";
}

export function join(path: string, name: string): string {
  return path === "/" ? `/${name}` : `${path}/${name}`;
}

export function nameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1) || "Files";
}

/** Whether something can be called `name`. The server knows more, like how long it can be. */
export function isName(name: string): boolean {
  return name !== "" && name !== "." && name !== ".." && !name.includes("/");
}

/** Whether `path` is `folder`, or in it. */
export function isIn(path: string, folder: string): boolean {
  return path === folder || folder === "/" || path.startsWith(`${folder}/`);
}

/** Where `path` is, now that `from` is `to`. */
export function renamed(path: string, from: string, to: string): string {
  return isIn(path, from) ? to + path.slice(from.length) : path;
}

/** The history, now that `from` is `to`. */
export function replace(history: History, from: string, to: string): History {
  if (!history.paths.some((path) => isIn(path, from))) return history;
  return { ...history, paths: history.paths.map((path) => renamed(path, from, to)) };
}

/** The folders that lead to `path`, and itself. */
export function parts(path: string): { name: string; path: string }[] {
  const names = path.split("/").filter(Boolean);
  return ["/", ...names.map((_, i) => `/${names.slice(0, i + 1).join("/")}`)].map((path) => ({ name: nameOf(path), path }));
}

/** The folders with a column of their own. `chosen` is a folder in the last one, which shows what is in it. */
export function trail(path: string, chosen?: string): string[] {
  const folders = parts(path).map((part) => part.path);
  return chosen ? [...folders, join(path, chosen)] : folders;
}

/** What leads from `folder` to `path`. Empty when nothing does. */
export function nextOn(folder: string, path: string): string {
  if (folder === path || !isIn(path, folder)) return "";
  return path.slice(folder === "/" ? 1 : folder.length + 1).split("/")[0] ?? "";
}

/** `data` if it is a view, or a new one: it comes from what the browser saved. */
export function asView(data: unknown): View {
  const view = data as View | null | undefined;
  const paths = view?.history?.paths;
  const isView =
    Array.isArray(paths) &&
    paths.every((path) => typeof path === "string") &&
    paths[view?.history.index ?? -1] !== undefined &&
    ["name", "size", "modified", "kind"].includes(view?.sort ?? "") &&
    ["list", "grid", "columns"].includes(view?.view ?? "");
  return isView ? (view as View) : start("/");
}
