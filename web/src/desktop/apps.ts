import type { Component } from "svelte";
import Files from "../apps/files/Files.svelte";
import { start } from "../apps/files/history";
import Settings from "../apps/settings/Settings.svelte";
import Trash from "../apps/trash/Trash.svelte";
import Viewer from "../apps/viewer/Viewer.svelte";
import type { Shape } from "../icons/phosphor";
import type { User } from "../lib/types";

/** What the component of an app gets. */
export type AppProps = {
  user: User;
  /** What it saved with `update`, or what it was opened with. */
  data: unknown;
  /** Whether it is the window on top. */
  active: boolean;
  update: (data: unknown) => void;
  setTitle: (title: string) => void;
  openWindow: (app: string, data: unknown) => void;
};

export type App = {
  id: string;
  name: string;
  icon: Shape;
  component: Component<AppProps>;
  size: { width: number; height: number };
  /** What a new window starts with. */
  data: () => unknown;
  /** Its first line is the title bar: it has `data-window-bar`, and leaves room for the window's buttons. */
  hasBar?: boolean;
};

export const apps: App[] = [
  { id: "files", name: "Files", icon: "folder", component: Files, size: { width: 1000, height: 600 }, data: () => start("/"), hasBar: true },
  { id: "trash", name: "Trash", icon: "trash", component: Trash, size: { width: 760, height: 460 }, data: () => null },
  { id: "settings", name: "Settings", icon: "settings", component: Settings, size: { width: 820, height: 580 }, data: () => "desktop" },
  { id: "viewer", name: "Viewer", icon: "file", component: Viewer, size: { width: 860, height: 620 }, data: () => "" },
];

export function appOf(id: string): App | undefined {
  return apps.find((app) => app.id === id);
}
